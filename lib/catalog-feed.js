import { activeRecords } from './catalog.js';
import { comparisonFields } from './price-comparison.js';

export const MAX_FEED_AGE_MS=300000;
const MAX_RECORDS=2000;
const stringFields=['id','kind','title','store','category','brand','model','productId','productType','source','state','url','verifiedAt','expiresAt','benefit','code','conditions','imageUrl'];
const moneyFields=['priceCents','previousPriceCents','discountCents','minPurchaseCents'];

export function readCatalogFeed(value,now=Date.now()){
  if(!value||typeof value!=='object'||value.schemaVersion!==1||!Array.isArray(value.records)||value.records.length>MAX_RECORDS)throw new Error('Invalid catalog feed schema');
  const generated=typeof value.generatedAt==='string'?Date.parse(value.generatedAt):NaN;
  if(!Number.isFinite(now)||!Number.isFinite(generated)||generated>now+30000||now-generated>MAX_FEED_AGE_MS)throw new Error('Stale or invalid catalog feed');
  const records=value.records.filter(r=>r&&typeof r==='object'&&!Array.isArray(r)).map(r=>{
    const out={};
    for(const k of stringFields)if(typeof r[k]==='string')out[k]=r[k];
    for(const k of moneyFields)if(Number.isSafeInteger(r[k])&&r[k]>=0)out[k]=r[k];
    if(Number.isFinite(r.discountPercent)&&r.discountPercent>=0&&r.discountPercent<=100)out.discountPercent=r.discountPercent;
    if(typeof r.automatic==='boolean')out.automatic=r.automatic;
    if(typeof r.safeToPublish==='boolean')out.safeToPublish=r.safeToPublish;
    Object.assign(out,comparisonFields(r));
    return out;
  });
  return activeRecords(records,now);
}
