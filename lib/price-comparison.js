import { activeRecords, normalizeText } from './catalog.js';

/** Syntax/checksum verification is not proof of product ownership or variant identity. */
export function normalizeGtin(value){
  if(typeof value!=='string')return null;
  const digits=value.trim();
  if(!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(digits)||/^0+$/.test(digits))return null;
  let total=0,weight=1;
  for(let i=digits.length-1;i>=0;i--){total+=Number(digits[i])*weight;weight=weight===1?3:1;}
  return total%10===0?digits.padStart(14,'0'):null;
}
/** A trusted producer must establish identical variant, quantity and price conditions. */
export function comparisonFields(record){
  const gtin=normalizeGtin(record?.gtin);
  if(!gtin||record.kind!=='offer'||record.condition!=='new'||record.comparisonEligible!==true||!Number.isSafeInteger(record.priceCents)||record.priceCents<=0)return {};
  return {gtin,condition:'new',comparisonEligible:true};
}
export function compareOffers(records,{query='',now=Date.now()}={}){
  const groups=new Map();
  for(const record of activeRecords(records,now)){
    const {gtin}=comparisonFields(record);
    if(!gtin)continue;
    const store=normalizeText(record.store);
    if(!groups.has(gtin))groups.set(gtin,new Map());
    const stores=groups.get(gtin),previous=stores.get(store);
    if(!previous||record.priceCents<previous.priceCents||(record.priceCents===previous.priceCents&&Date.parse(record.verifiedAt)>Date.parse(previous.verifiedAt)))stores.set(store,record);
  }
  const normalized=normalizeText(query),words=normalized.split(/\s+/).filter(Boolean),queryGtin=normalizeGtin(query);
  return [...groups.entries()].filter(([,stores])=>stores.size>=2).map(([gtin,stores])=>{
    const offers=[...stores.values()].sort((a,b)=>a.priceCents-b.priceCents||Date.parse(b.verifiedAt)-Date.parse(a.verifiedAt)||a.id.localeCompare(b.id));
    return {gtin,title:offers[0].title,offers};
  }).filter(group=>{
    const text=normalizeText([group.gtin,...group.offers.flatMap(r=>[r.title,r.store,r.brand,r.model])].filter(Boolean).join(' '));
    return !words.length||queryGtin===group.gtin||words.every(w=>text.includes(w));
  }).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')||a.gtin.localeCompare(b.gtin));
}
