import test from 'node:test';
import assert from 'node:assert/strict';
import * as catalog from '../lib/catalog.js';
const now = Date.parse('2026-12-01T12:00:00Z');
const offer = { id:'test-1', kind:'offer', title:'Monitor portátil', store:'Amazon', category:'tvs-monitores', productId:'fixture', source:'fixture-only', state:'active', safeToPublish:true, url:'https://example.com/item', verifiedAt:'2026-12-01T11:00:00Z', expiresAt:'2026-12-02T12:00:00Z', priceCents:25000 };
test('rejects expired, unsafe and invalid entries', () => {
  assert.deepEqual(catalog.activeRecords([offer,{...offer,id:'unsafe',safeToPublish:false},{...offer,id:'expired',expiresAt:'2026-12-01T12:00:00Z'},{...offer,id:'url',url:'javascript:alert(1)'},{...offer,id:'price',priceCents:-1},{...offer,id:'future',verifiedAt:'2026-12-01T13:00:00Z'},{...offer,id:'creds',url:'https://a:b@example.com/'}],now).map(x=>x.id),['test-1']);
});
test('rejects missing source and duplicate ids', () => {
  assert.equal(catalog.activeRecords([offer,offer,{...offer,id:'missing',source:''}],now).length,1);
});
test('normalizes accents and combines store/category/price filters', () => {
  assert.deepEqual(catalog.filterRecords([offer,{...offer,id:'other',store:'Magalu'}],{query:'PORTATIL',store:'Amazon',category:'tvs-monitores',maxPriceCents:30000}).map(x=>x.id),['test-1']);
  assert.deepEqual(catalog.filterRecords([offer],{maxPriceCents:24000}),[]);
});
test('sorts by price without mutating the input', () => {
  const items=[offer,{...offer,id:'low',priceCents:100}];
  assert.deepEqual(catalog.filterRecords(items,{sort:'price-asc'}).map(x=>x.id),['low','test-1']);
  assert.equal(items[0].id,'test-1');
});
test('coupons require a benefit and explicit code or automatic mode', () => {
  const c={...offer,id:'coupon',kind:'coupon',benefit:'Desconto de teste',code:'FIXTURE',automatic:false};
  assert.equal(catalog.activeRecords([c,{...c,id:'bad',code:''},{...c,id:'auto',code:'',automatic:true}],now).length,2);
});
