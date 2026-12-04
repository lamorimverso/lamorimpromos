import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { activeRecords, CATEGORIES, normalizeText } from '../../lib/catalog.js';
import { parseAlertQuery, matchesAlert } from '../../lib/alert-rules.js';
import { comparisonFields, normalizeGtin } from '../../lib/price-comparison.js';

export class MarketplaceError extends Error {
  constructor(message,status=400){super(message);this.name='MarketplaceError';this.status=status;}
}
const fail=(message,status)=>{throw new MarketplaceError(message,status);};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n&&!/[\u0000-\u001f\u007f]/u.test(v);
const id=v=>text(v,128)&&/^[a-zA-Z0-9_.:-]+$/.test(v);
const owner=v=>{if(!id(v))fail('Invalid owner');return v;};
const cents=v=>Number.isSafeInteger(v)&&v>=0;
const percent=v=>Number.isFinite(v)&&v>=0&&v<=100;
const timestamp=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v)?Date.parse(v):NaN;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const MAX_ACTIVE_ALERTS=5000, MAX_OWNER_ALERTS=50;
function url(value){
  if(!text(value,4096))return false;
  try{
    const u=new URL(value),host=u.hostname.toLowerCase().replace(/^\[|\]$/g,'');
    return u.protocol==='https:'&&!u.username&&!u.password&&host.includes('.')&&!isIP(host)&&!host.endsWith('.local')&&!host.endsWith('.internal')&&!host.endsWith('.');
  }catch{return false;}
}
function sanitize(record,now){
  if(!object(record)||!id(record.id)||!text(record.title,300)||!text(record.store,100)||!text(record.source,120)||
     !url(record.url)||!Number.isFinite(timestamp(record.verifiedAt))||!Number.isFinite(timestamp(record.expiresAt)))fail('Invalid catalog record');
  const result={id:record.id,kind:record.kind,title:record.title,store:record.store,source:record.source,
    state:record.state,safeToPublish:record.safeToPublish,url:record.url,verifiedAt:record.verifiedAt,expiresAt:record.expiresAt};
  for(const [key,limit] of Object.entries({category:80,brand:100,model:150,productId:128,productType:80,benefit:200,code:100,conditions:1500})){
    if(record[key]!==undefined&&record[key]!==null&&record[key]!==''){
      if(!text(record[key],limit))fail('Invalid catalog field');
      result[key]=record[key];
    }
  }
  for(const key of ['priceCents','previousPriceCents','discountCents','minPurchaseCents']){
    if(record[key]!==undefined&&record[key]!==null){if(!cents(record[key]))fail('Invalid monetary field');result[key]=record[key];}
  }
  if(record.discountPercent!==undefined&&record.discountPercent!==null){if(!percent(record.discountPercent))fail('Invalid discount');result.discountPercent=record.discountPercent;}
  if(record.automatic!==undefined){if(typeof record.automatic!=='boolean')fail('Invalid coupon mode');result.automatic=record.automatic;}
  if(record.imageUrl){if(!url(record.imageUrl))fail('Invalid image URL');result.imageUrl=record.imageUrl;}
  if(result.previousPriceCents!==undefined&&result.priceCents!==undefined&&result.previousPriceCents<=result.priceCents)delete result.previousPriceCents;
  Object.assign(result,comparisonFields(record));
  if(!activeRecords([result],now).length)fail('Record is not currently eligible for publication');
  return result;
}
function cleanFilters(value){
  if(!object(value))fail('Invalid alert filters');
  const result={};
  for(const key of ['maxPriceCents','minDiscountCents','maxMinPurchaseCents']){
    if(value[key]!=null){if(!cents(value[key]))fail('Invalid alert price');result[key]=value[key];}
  }
  if(value.minDiscountPercent!=null){if(!percent(value.minDiscountPercent))fail('Invalid alert discount');result.minDiscountPercent=value.minDiscountPercent;}
  if(value.store!=null&&value.store!==''){if(!text(value.store,100))fail('Invalid store');result.store=value.store;}
  if(value.category!=null&&value.category!==''){if(!CATEGORIES.some(([k])=>k===value.category))fail('Invalid category');result.category=value.category;}
  return result;
}
function fingerprint(record){
  const key=record.kind==='offer'?record.productId:normalizeText(record.code||record.benefit)+'|'+normalizeText(record.title);
  return hash([record.kind,normalizeText(record.store),key,record.priceCents??null,record.discountCents??null,record.discountPercent??null,record.minPurchaseCents??null,normalizeText(record.conditions)]);
}
export function openMarketplace(path){
  const db=new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS records (
      id TEXT PRIMARY KEY, verified INTEGER NOT NULL, expires INTEGER NOT NULL, payload TEXT
    );
    CREATE INDEX IF NOT EXISTS records_expiry ON records(expires);
    CREATE TABLE IF NOT EXISTS price_observations (
      record_id TEXT NOT NULL, verified INTEGER NOT NULL, gtin TEXT NOT NULL,
      store TEXT NOT NULL, price_cents INTEGER NOT NULL CHECK(price_cents>0),
      PRIMARY KEY(record_id,verified)
    );
    CREATE INDEX IF NOT EXISTS price_observations_gtin ON price_observations(gtin,verified DESC);
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY, digest TEXT NOT NULL, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, rule TEXT NOT NULL, filters TEXT NOT NULL,
      state TEXT NOT NULL CHECK(state IN ('active','paused')), created INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS alerts_owner ON alerts(owner);
    CREATE INDEX IF NOT EXISTS alerts_state ON alerts(state);
    CREATE TABLE IF NOT EXISTS inbox (
      alert_id TEXT NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
      fingerprint TEXT NOT NULL, record TEXT NOT NULL, created INTEGER NOT NULL,
      PRIMARY KEY(alert_id,fingerprint)
    );
  `);
  function transaction(fn){
    db.exec('BEGIN IMMEDIATE');
    try{const value=fn();db.exec('COMMIT');return value;}catch(e){db.exec('ROLLBACK');throw e;}
  }
  function event(eventId,digest,now,fn){
    if(!id(eventId)||!Number.isSafeInteger(now))fail('Invalid event');
    return transaction(()=>{
      const old=db.prepare('SELECT digest FROM events WHERE id=?').get(eventId);
      if(old){if(old.digest!==digest)fail('Event ID conflict',409);return {status:'duplicate'};}
      const result=fn();
      db.prepare('INSERT INTO events(id,digest,created) VALUES(?,?,?)').run(eventId,digest,now);
      return result;
    });
  }
  function ingest(eventId,record,now=Date.now()){
    const clean=sanitize(record,now),verified=timestamp(clean.verifiedAt),expires=timestamp(clean.expiresAt);
    return event(eventId,hash(['upsert',clean]),now,()=>{
      const previous=db.prepare('SELECT verified FROM records WHERE id=?').get(clean.id);
      if(previous&&previous.verified>=verified)return {status:'stale'};
      db.prepare('INSERT INTO records(id,verified,expires,payload) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET verified=excluded.verified,expires=excluded.expires,payload=excluded.payload').run(clean.id,verified,expires,JSON.stringify(clean));
      if(clean.comparisonEligible===true){
        db.prepare('INSERT INTO price_observations(record_id,verified,gtin,store,price_cents) VALUES(?,?,?,?,?)').run(clean.id,verified,clean.gtin,clean.store,clean.priceCents);
      }
      const pending=db.prepare("SELECT id,rule,filters FROM alerts WHERE state='active'").all();
      const put=db.prepare('INSERT OR IGNORE INTO inbox(alert_id,fingerprint,record,created) VALUES(?,?,?,?)');
      const mark=fingerprint(clean);
      for(const alert of pending){
        if(matchesAlert(JSON.parse(alert.rule),clean,JSON.parse(alert.filters),now))put.run(alert.id,mark,JSON.stringify(clean),now);
      }
      return {status:'accepted'};
    });
  }
  function withdraw(eventId,recordId,verifiedAt,now=Date.now()){
    const verified=timestamp(verifiedAt);
    if(!id(recordId)||!Number.isFinite(verified)||verified>now)fail('Invalid withdrawal');
    return event(eventId,hash(['withdraw',recordId,verifiedAt]),now,()=>{
      const previous=db.prepare('SELECT verified,payload FROM records WHERE id=?').get(recordId);
      if(previous&&(previous.verified>verified||(previous.verified===verified&&previous.payload===null)))return {status:'stale'};
      db.prepare('INSERT INTO records(id,verified,expires,payload) VALUES(?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET verified=excluded.verified,expires=excluded.expires,payload=NULL').run(recordId,verified,verified);
      return {status:'withdrawn'};
    });
  }
  function catalog(now=Date.now(),limit=2000){
    if(!Number.isSafeInteger(limit)||limit<1||limit>2000)fail('Invalid catalog limit');
    return activeRecords(db.prepare('SELECT payload FROM records WHERE payload IS NOT NULL AND expires>? ORDER BY verified DESC,id LIMIT ?').all(now,limit).map(x=>JSON.parse(x.payload)),now);
  }
  function priceHistory(gtin,limit=200){
    const canonical=normalizeGtin(gtin);
    if(!canonical||!Number.isSafeInteger(limit)||limit<1||limit>500)fail('Invalid price history query');
    return db.prepare('SELECT gtin,store,price_cents AS priceCents,verified FROM price_observations WHERE gtin=? ORDER BY verified DESC,store COLLATE NOCASE,record_id LIMIT ?').all(canonical,limit).map(({verified,...point})=>({...point,verifiedAt:new Date(verified).toISOString()}));
  }
  function createAlerts(ownerId,query,filters={},now=Date.now()){
    owner(ownerId);
    let rules;
    try{rules=parseAlertQuery(query);}catch(e){fail(e.message);}
    const safeFilters=cleanFilters(filters);
    return transaction(()=>{
      const owned=db.prepare('SELECT COUNT(*) AS n FROM alerts WHERE owner=?').get(ownerId).n;
      const all=db.prepare('SELECT COUNT(*) AS n FROM alerts').get().n;
      if(owned+rules.length>MAX_OWNER_ALERTS||all+rules.length>MAX_ACTIVE_ALERTS)fail('Alert capacity reached',429);
      const insert=db.prepare("INSERT INTO alerts(id,owner,rule,filters,state,created) VALUES(?,?,?,?,'active',?)");
      return rules.map(rule=>{const a={id:randomUUID(),rule,filters:safeFilters,state:'active',created:now};insert.run(a.id,ownerId,JSON.stringify(rule),JSON.stringify(safeFilters),now);return a;});
    });
  }
  function listAlerts(ownerId){
    owner(ownerId);return db.prepare('SELECT id,rule,filters,state,created FROM alerts WHERE owner=? ORDER BY created,id').all(ownerId).map(a=>({...a,rule:JSON.parse(a.rule),filters:JSON.parse(a.filters)}));
  }
  function setAlertState(ownerId,alertId,state){
    owner(ownerId);if(!id(alertId)||!['active','paused'].includes(state))fail('Invalid alert state');
    return db.prepare('UPDATE alerts SET state=? WHERE id=? AND owner=?').run(state,alertId,ownerId).changes===1;
  }
  function deleteAlert(ownerId,alertId){
    owner(ownerId);if(!id(alertId))fail('Invalid alert ID');
    return db.prepare('DELETE FROM alerts WHERE id=? AND owner=?').run(alertId,ownerId).changes===1;
  }
  function inbox(ownerId){
    owner(ownerId);return db.prepare('SELECT i.alert_id AS alertId,i.record,i.created FROM inbox i JOIN alerts a ON a.id=i.alert_id WHERE a.owner=? ORDER BY i.created DESC,i.alert_id LIMIT 200').all(ownerId).map(x=>({...x,record:JSON.parse(x.record)}));
  }
  return {ingest,withdraw,catalog,priceHistory,createAlerts,listAlerts,setAlertState,deleteAlert,inbox,close:()=>db.close()};
}
