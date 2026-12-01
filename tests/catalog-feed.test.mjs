import test from 'node:test';
import assert from 'node:assert/strict';
const now=Date.parse('2026-12-01T12:00:00Z');
const item={id:'offer-1',kind:'offer',title:'SSD 2TB',store:'Amazon',category:'pc-gamer',productId:'p1',source:'test',state:'active',safeToPublish:true,url:'https://example.com/product',verifiedAt:'2026-12-01T11:00:00Z',expiresAt:'2026-12-02T12:00:00Z',priceCents:50000};
test('feed rejects unsupported schema and stale snapshots',async()=>{
  const {readCatalogFeed}=await import('../lib/catalog-feed.js');
  const feed={schemaVersion:1,generatedAt:new Date(now).toISOString(),records:[item]};
  assert.equal(readCatalogFeed(feed,now).length,1);
  assert.throws(()=>readCatalogFeed({...feed,schemaVersion:2},now));
  assert.throws(()=>readCatalogFeed({...feed,generatedAt:new Date(now-600000).toISOString()},now));
  assert.throws(()=>readCatalogFeed({...feed,generatedAt:'invalid'},now));
});
test('feed filters unsafe records and rejects excessive snapshots',async()=>{
  const {readCatalogFeed}=await import('../lib/catalog-feed.js');
  const base={schemaVersion:1,generatedAt:new Date(now).toISOString()};
  assert.deepEqual(readCatalogFeed({...base,records:[item,{...item,id:'expired',expiresAt:new Date(now).toISOString()},{...item,id:'unverified',safeToPublish:false}]},now).map(x=>x.id),['offer-1']);
  assert.throws(()=>readCatalogFeed({...base,records:Array(2001).fill(item)},now));
});
