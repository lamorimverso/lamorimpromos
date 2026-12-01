import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { MarketplaceError } from './store.mjs';

const MAX_BYTES=64*1024;
const validOrigin=value=>{
  try{const u=new URL(value);return u.origin===value&&['https:','http:'].includes(u.protocol);}
  catch{return false;}
};
function authorized(header,token){
  if(typeof header!=='string'||!header.startsWith('Bearer '))return false;
  const candidate=Buffer.from(header.slice(7)),expected=Buffer.from(token);
  return candidate.length===expected.length&&timingSafeEqual(candidate,expected);
}
async function readJson(req){
  if(req.headers['content-type']?.split(';')[0]?.trim()!=='application/json')throw new MarketplaceError('JSON required',415);
  const declared=Number(req.headers['content-length']);
  if(Number.isFinite(declared)&&declared>MAX_BYTES)throw new MarketplaceError('Request too large',413);
  let size=0;const chunks=[];
  for await(const chunk of req){
    size+=chunk.length;if(size>MAX_BYTES)throw new MarketplaceError('Request too large',413);
    chunks.push(chunk);
  }
  let data;try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new MarketplaceError('Invalid JSON');}
  if(!data||typeof data!=='object'||Array.isArray(data))throw new MarketplaceError('JSON object required');
  return data;
}

export function createMarketplaceServer({store,token,origin,clock=Date.now}){
  if(typeof token!=='string'||Buffer.byteLength(token)<32||/\s/.test(token))throw new Error('A strong server token is required');
  if(origin&&!validOrigin(origin))throw new Error('Invalid public origin');
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options','nosniff');
    const send=(status,value)=>{if(res.destroyed||res.writableEnded)return;res.writeHead(status);res.end(JSON.stringify(value));};
    try{
      const target=new URL(req.url||'/','http://localhost');
      const path=target.pathname,method=req.method;
      if(method==='GET'&&path==='/healthz')return send(200,{status:'ok'});
      if(method==='GET'&&path==='/v1/catalog'){
        res.setHeader('Vary','Origin');
        if(origin&&req.headers.origin===origin)res.setHeader('Access-Control-Allow-Origin',origin);
        const now=clock();
        return send(200,{schemaVersion:1,generatedAt:new Date(now).toISOString(),records:store.catalog(now)});
      }
      if(!path.startsWith('/v1/internal/'))return send(404,{error:'Not found'});
      if(!authorized(req.headers.authorization,token)){
        res.setHeader('WWW-Authenticate','Bearer');
        return send(401,{error:'Unauthorized'});
      }
      if(method==='POST'&&path==='/v1/internal/events'){
        const data=await readJson(req);
        if(data.type==='withdraw')return send(200,store.withdraw(data.eventId,data.recordId,data.verifiedAt,clock()));
        if(data.type!==undefined&&data.type!=='upsert')throw new MarketplaceError('Invalid event type');
        return send(200,store.ingest(data.eventId,data.record,clock()));
      }
      if(method==='POST'&&path==='/v1/internal/alerts'){
        const data=await readJson(req);
        return send(201,{alerts:store.createAlerts(data.owner,data.query,data.filters??{},clock())});
      }
      if(method==='GET'&&path==='/v1/internal/alerts')return send(200,{alerts:store.listAlerts(target.searchParams.get('owner'))});
      if(method==='GET'&&path==='/v1/internal/inbox')return send(200,{items:store.inbox(target.searchParams.get('owner'))});
      const match=path.match(/^\/v1\/internal\/alerts\/([a-zA-Z0-9-]+)$/);
      if(match&&method==='PATCH'){
        const data=await readJson(req);
        return store.setAlertState(data.owner,match[1],data.state)?send(200,{updated:true}):send(404,{error:'Not found'});
      }
      if(match&&method==='DELETE'){
        return store.deleteAlert(target.searchParams.get('owner'),match[1])?send(200,{deleted:true}):send(404,{error:'Not found'});
      }
      return send(404,{error:'Not found'});
    }catch(e){
      if(e instanceof MarketplaceError)return send(e.status,{error:e.message});
      return send(500,{error:'Internal service error'});
    }
  });
  server.requestTimeout=10000;server.headersTimeout=8000;server.keepAliveTimeout=3000;
  return server;
}
