import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const now=Date.parse('2026-12-01T12:00:00Z');
const offer={id:'o1',kind:'offer',title:'Notebook RTX 5070',store:'Amazon',category:'pc-gamer',productId:'p1',source:'authorized-test',state:'active',safeToPublish:true,url:'https://example.com/product',verifiedAt:'2026-12-01T11:00:00Z',expiresAt:'2026-12-02T12:00:00Z',priceCents:400000};
async function withStore(fn){
  const {openMarketplace}=await import('../services/marketplace/store.mjs');
  const dir=mkdtempSync(join(tmpdir(),'lp-test-'));
  const path=join(dir,'db.sqlite');
  let store;
  try{store=openMarketplace(path);await fn(store,path,openMarketplace);}
  finally{store?.close();rmSync(dir,{recursive:true,force:true});}
}
test('persistent catalog exports only approved fields and excludes expired records',()=>withStore((s,path,open)=>{
  assert.equal(s.ingest('e1',{...offer,privateToken:'must-not-leak'},now).status,'accepted');
  const other=open(path);
  try{const items=other.catalog(now);assert.equal(items.length,1);assert.equal(items[0].privateToken,undefined);assert.equal(items[0].priceCents,400000);assert.deepEqual(other.catalog(Date.parse(offer.expiresAt)),[]);}
  finally{other.close();}
}));
test('ingestion rejects unsafe records and rejects conflicting event replay',()=>withStore(s=>{
  assert.throws(()=>s.ingest('bad',{...offer,safeToPublish:false},now));
  assert.equal(s.ingest('e1',offer,now).status,'accepted');
  assert.equal(s.ingest('e1',offer,now).status,'duplicate');
  assert.throws(()=>s.ingest('e1',{...offer,priceCents:300000},now));
  assert.equal(s.catalog(now)[0].priceCents,400000);
}));
test('older offer events cannot revive a withdrawn item',()=>withStore(s=>{
  s.ingest('e1',offer,now);
  s.withdraw('e2','o1','2026-12-01T11:30:00Z',now);
  assert.deepEqual(s.catalog(now),[]);
  assert.equal(s.ingest('e3',offer,now).status,'stale');
  assert.deepEqual(s.catalog(now),[]);
}));
test('matching alert is durable, deduplicated and isolated by owner',()=>withStore((s,path,open)=>{
  const a=s.createAlerts('owner-a','notebook +rtx -usado',{maxPriceCents:400000},now)[0];
  s.createAlerts('owner-b','iphone',{},now);
  s.ingest('e1',offer,now);
  s.ingest('e2',{...offer,id:'o2',verifiedAt:'2026-12-01T11:30:00Z'},now);
  assert.equal(s.inbox('owner-a').length,1);
  assert.deepEqual(s.inbox('owner-b'),[]);
  assert.equal(s.listAlerts('owner-a')[0].id,a.id);
  assert.equal(s.setAlertState('owner-b',a.id,'paused'),false);
  const other=open(path);
  try{assert.equal(other.inbox('owner-a').length,1);assert.equal(other.listAlerts('owner-a').length,1);}finally{other.close();}
}));
test('paused alerts do not match; significant price change may match after resume',()=>withStore(s=>{
  const a=s.createAlerts('owner-a','notebook',{},now)[0];
  s.ingest('e1',offer,now);s.setAlertState('owner-a',a.id,'paused');
  s.ingest('e2',{...offer,priceCents:390000,verifiedAt:'2026-12-01T11:20:00Z'},now);
  assert.equal(s.inbox('owner-a').length,1);
  s.setAlertState('owner-a',a.id,'active');
  s.ingest('e3',{...offer,priceCents:380000,verifiedAt:'2026-12-01T11:30:00Z'},now);
  assert.equal(s.inbox('owner-a').length,2);
  assert.equal(s.deleteAlert('owner-b',a.id),false);
  assert.equal(s.deleteAlert('owner-a',a.id),true);
  assert.deepEqual(s.inbox('owner-a'),[]);
}));
test('private API rejects unauthenticated events and public catalog is sanitized',async()=>{
  const {openMarketplace}=await import('../services/marketplace/store.mjs');
  const {createMarketplaceServer}=await import('../services/marketplace/http.mjs');
  const s=openMarketplace(':memory:');
  const token='test-only-'+ 'x'.repeat(40);
  const server=createMarketplaceServer({store:s,token,origin:'https://lamorimverso.github.io',clock:()=>now});
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const base='http://127.0.0.1:'+server.address().port;
    const body=JSON.stringify({eventId:'e1',record:{...offer,privateToken:'nope'}});
    const send=(authorization)=>fetch(base+'/v1/internal/events',{method:'POST',headers:{'Content-Type':'application/json',...(authorization?{Authorization:authorization}:{})},body});
    assert.equal((await send(null)).status,401);
    assert.equal((await send('Bearer wrong')).status,401);
    assert.equal((await send('Bearer '+token)).status,200);
    const result=await fetch(base+'/v1/catalog',{headers:{Origin:'https://lamorimverso.github.io'}});
    assert.equal(result.status,200);
    assert.equal(result.headers.get('access-control-allow-origin'),'https://lamorimverso.github.io');
    assert.equal((await result.json()).records[0].privateToken,undefined);
    const forbidden=await fetch(base+'/v1/catalog',{headers:{Origin:'https://untrusted.example'}});
    assert.equal(forbidden.headers.get('access-control-allow-origin'),null);
    assert.equal((await fetch(base+'/v1/internal/alerts?owner=owner-a')).status,401);
  }finally{await new Promise(resolve=>server.close(resolve));s.close();}
});
