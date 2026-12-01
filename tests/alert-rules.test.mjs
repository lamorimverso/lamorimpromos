import test from 'node:test';
import assert from 'node:assert/strict';
import * as alerts from '../lib/alert-rules.js';
const now = Date.parse('2026-12-01T12:00:00Z');
const offer = {id:'a',kind:'offer',title:'Notebook RTX 5070',store:'Amazon',category:'pc-gamer',productId:'p',source:'fixture',state:'active',safeToPublish:true,url:'https://example.com/item',verifiedAt:'2026-12-01T11:00:00Z',expiresAt:'2026-12-02T12:00:00Z',priceCents:400000};
test('parses comma-separated groups, quoted phrases and exclusion',()=>{
  const [a,b]=alerts.parseAlertQuery('notebook +"rtx 5070" -usado, SSD +2TB');
  assert.deepEqual(a.required,['notebook','rtx 5070']); assert.deepEqual(a.excluded,['usado']);
  assert.deepEqual(b.required,['ssd','2tb']);
});
test('rejects malformed, negative-only, contradictory and excessive expressions',()=>{
  for(const q of ['','-usado','notebook +','a,,b','a -a','"a','a,b,c,d,e,f']) assert.throws(()=>alerts.parseAlertQuery(q));
});
test('matches whole normalized terms and price only when valid',()=>{
  const [r]=alerts.parseAlertQuery('NOTEBOOK +RTX -usado');
  assert.equal(alerts.matchesAlert(r,offer,{maxPriceCents:400000},now),true);
  assert.equal(alerts.matchesAlert(r,{...offer,title:'Notebook RTX usado'},{},now),false);
  assert.equal(alerts.matchesAlert(r,{...offer,title:'Notebooks RTX'},{},now),false);
  assert.equal(alerts.matchesAlert(r,offer,{maxPriceCents:399999},now),false);
  assert.equal(alerts.matchesAlert(r,{...offer,expiresAt:'2026-12-01T12:00:00Z'},{},now),false);
});
test('coupon rules do not match ordinary products and require stated conditions',()=>{
  const [r]=alerts.parseAlertQuery('cupom shopee');
  const coupon={...offer,kind:'coupon',title:'Desconto selecionados',store:'Shopee',benefit:'15% OFF',code:'FIXTURE',discountPercent:15,minPurchaseCents:5000};
  assert.equal(alerts.matchesAlert(r,{...offer,store:'Shopee'},{},now),false);
  assert.equal(alerts.matchesAlert(r,coupon,{minDiscountPercent:15,maxMinPurchaseCents:5000},now),true);
  assert.equal(alerts.matchesAlert(r,{...coupon,discountPercent:undefined},{minDiscountPercent:10},now),false);
});
test('console alerts exclude accessories and ambiguous product types',()=>{
  const [r]=alerts.parseAlertQuery('ps5');
  assert.equal(alerts.matchesAlert(r,{...offer,title:'PlayStation 5 Slim',productType:'console'},{},now),true);
  assert.equal(alerts.matchesAlert(r,{...offer,title:'Controle PS5',productType:'accessory'},{},now),false);
  assert.equal(alerts.matchesAlert(r,{...offer,title:'PS5'},{},now),false);
});
test('quiet hours spanning midnight apply to the starting weekday',()=>{
  const pref={enabled:true,start:'22:00',end:'07:00',days:[1],timeZone:'America/Sao_Paulo'};
  assert.equal(alerts.inQuietHours(pref,new Date('2026-12-01T04:00:00Z')),true);
  assert.equal(alerts.inQuietHours(pref,new Date('2026-12-01T13:00:00Z')),false);
  assert.equal(alerts.inQuietHours({...pref,enabled:false},new Date('2026-12-01T04:00:00Z')),false);
});
