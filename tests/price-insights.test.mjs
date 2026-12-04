import test from 'node:test';
import assert from 'node:assert/strict';
const now=Date.parse('2026-12-04T12:00:00Z');
const item={id:'a',kind:'offer',title:'SSD 2 TB',store:'Amazon',category:'pc-gamer',productId:'sku-a',source:'ci-fixture-only',state:'active',safeToPublish:true,url:'https://example.com/a',verifiedAt:'2026-12-04T10:00:00Z',expiresAt:'2026-12-05T12:00:00Z',priceCents:100000,gtin:'4006381333931',condition:'new',comparisonEligible:true};
test('GTIN canonicalization preserves zeroes and checks the checksum',async()=>{
 const {normalizeGtin}=await import('../lib/price-comparison.js');
 assert.equal(normalizeGtin('4006381333931'),'04006381333931');
 assert.equal(normalizeGtin('04006381333931'),'04006381333931');
 assert.equal(normalizeGtin('4006381333932'),null);
 assert.equal(normalizeGtin('00000000000000'),null);
 assert.equal(normalizeGtin(4006381333931),null);
});
test('comparison only groups eligible identical new items from distinct stores',async()=>{
 const {compareOffers}=await import('../lib/price-comparison.js');
 const records=[item,{...item,id:'b',store:'Magalu',productId:'sku-b',priceCents:90000,gtin:'04006381333931'},
 {...item,id:'same-store',store:'amazon',priceCents:110000},{...item,id:'different',store:'Loja C',gtin:'5901234123457',priceCents:50000},
 {...item,id:'used',store:'Loja D',condition:'used',priceCents:50000},{...item,id:'conditional',store:'Loja E',comparisonEligible:false,priceCents:10000},
 {...item,id:'missing-id',store:'Loja F',gtin:undefined,priceCents:10000},{...item,id:'expired',store:'Loja G',expiresAt:'2026-12-04T12:00:00Z'}];
 const groups=compareOffers(records,{now,query:'ssd'});
 assert.equal(groups.length,1);
 assert.equal(groups[0].gtin,'04006381333931');
 assert.deepEqual(groups[0].offers.map(x=>x.id),['b','a']);
 assert.equal(compareOffers(records,{now,query:'geladeira'}).length,0);
 assert.equal(compareOffers([item,{...item,id:'same-store',store:'amazon'}],{now}).length,0);
});
test('the public feed preserves comparison metadata and fails closed for invalid metadata',async()=>{
 const {readCatalogFeed}=await import('../lib/catalog-feed.js');
 const result=readCatalogFeed({schemaVersion:1,generatedAt:new Date(now).toISOString(),records:[item,{...item,id:'bad',gtin:'4006381333932'}]},now);
 assert.equal(result[0].gtin,'04006381333931');
 assert.equal(result[0].comparisonEligible,true);
 assert.equal(result[1].comparisonEligible,undefined);
});
test('price observations are recorded from accepted verified events, not inferred from previousPrice',async()=>{
 const {openMarketplace}=await import('../services/marketplace/store.mjs');
 const s=openMarketplace(':memory:');
 try{
  assert.equal(s.ingest('e1',{...item,previousPriceCents:150000},now).status,'accepted');
  assert.equal(s.ingest('e1',{...item,previousPriceCents:150000},now).status,'duplicate');
  s.ingest('e2',{...item,verifiedAt:'2026-12-04T11:00:00Z',priceCents:80000},now);
  s.ingest('e3',{...item,id:'conditional',comparisonEligible:false,priceCents:1000},now);
  s.ingest('e4',{...item,id:'b',store:'Magalu',priceCents:90000},now);
  s.withdraw('e5','a','2026-12-04T11:30:00Z',now);
  const observations=s.priceHistory('4006381333931');
  assert.deepEqual(observations.map(x=>x.priceCents),[80000,100000,90000]);
  assert.deepEqual(observations.map(x=>x.store),['Amazon','Amazon','Magalu']);
  assert.throws(()=>s.priceHistory('bad'));
  assert.throws(()=>s.priceHistory('4006381333931',501));
  assert.equal(s.catalog(now).some(x=>x.id==='a'),false);
 }finally{s.close();}
});
