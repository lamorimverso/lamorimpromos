import { activeRecords, normalizeText } from './catalog.js';
const terms = value => normalizeText(value).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const has = (text,term) => (' '+text+' ').includes(' '+term+' ');
export function parseAlertQuery(input) {
  if (typeof input !== 'string' || !input.trim() || input.length > 300) throw new Error('Informe uma busca de até 300 caracteres.');
  const groups=[]; let required=[],excluded=[],i=0;
  function finish() {
    if (!required.length || required.some(t=>excluded.includes(t))) throw new Error('Cada alerta exige termos positivos e não contraditórios.');
    if (groups.length >= 5) throw new Error('Crie no máximo cinco regras por vez.');
    groups.push({required:[...new Set(required)],excluded:[...new Set(excluded)]}); required=[]; excluded=[];
  }
  while(i<input.length) {
    if (/\s/u.test(input[i])) {i++;continue;}
    if(input[i]===','){finish();i++;continue;}
    let sign='+'; if(input[i]==='+'||input[i]==='-') sign=input[i++];
    if(i===input.length||/[\s,]/u.test(input[i])) throw new Error('Termo ausente após o operador.');
    let token='';
    if(input[i]==='"'){
      i++; const end=input.indexOf('"',i); if(end<0) throw new Error('Aspas não fechadas.');
      token=input.slice(i,end);i=end+1;
      if(i<input.length&&!/[\s,]/u.test(input[i])) throw new Error('Separe os termos por espaços.');
    }else{
      const start=i;while(i<input.length&&!/[\s,]/u.test(input[i]))i++;
      token=input.slice(start,i);
      if(/["+]/u.test(token)||token.startsWith('-')) throw new Error('Expressão inválida.');
    }
    const normalized=terms(token);if(!normalized)throw new Error('Termo vazio.');
    (sign==='-'?excluded:required).push(normalized);
  }
  finish();return groups;
}
function threshold(value,limit,compare,valid) {return limit==null||(valid(value)&&valid(limit)&&compare(value,limit));}
const cents=v=>Number.isSafeInteger(v)&&v>=0;
const percent=v=>Number.isFinite(v)&&v>=0&&v<=100;
export function matchesAlert(rule,record,filters={},now=Date.now()) {
  if(!rule||!Array.isArray(rule.required)||!rule.required.length||!Array.isArray(rule.excluded)||!activeRecords([record],now).length)return false;
  const positive=rule.required.join(' ');
  const couponRule=rule.required.includes('cupom');
  if(couponRule&&record.kind!=='coupon')return false;
  const consoleRule=rule.required.some(x=>x==='ps5'||x==='playstation 5')||has(positive,'playstation 5');
  const accessoryRule=rule.required.some(x=>['controle','acessorio','headset','capa','jogo','suporte','carregador'].some(a=>has(x,a)));
  if(consoleRule&&!accessoryRule&&record.productType!=='console')return false;
  let indexed=terms([record.title,record.store,record.brand,record.model,record.category,record.benefit,record.code,record.kind==='coupon'?'cupom':''].filter(Boolean).join(' '));
  if(has(indexed,'ps5'))indexed+=' playstation 5'; if(has(indexed,'playstation 5'))indexed+=' ps5';
  if(!rule.required.every(t=>typeof t==='string'&&t&&has(indexed,t))||rule.excluded.some(t=>typeof t==='string'&&t&&has(indexed,t)))return false;
  if(filters.store&&record.store!==filters.store||filters.category&&record.category!==filters.category)return false;
  return threshold(record.priceCents,filters.maxPriceCents,(a,b)=>a<=b,cents)&&
    threshold(record.discountCents,filters.minDiscountCents,(a,b)=>a>=b,cents)&&
    threshold(record.discountPercent,filters.minDiscountPercent,(a,b)=>a>=b,percent)&&
    threshold(record.minPurchaseCents,filters.maxMinPurchaseCents,(a,b)=>a<=b,cents);
}
function minute(value) {if(typeof value!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return null;const [h,m]=value.split(':').map(Number);return h*60+m;}
export function inQuietHours(pref,date=new Date()) {
  if(!pref?.enabled||!Array.isArray(pref.days)||!Number.isFinite(date.getTime()))return false;
  const start=minute(pref.start),end=minute(pref.end);if(start===null||end===null||start===end)return false;
  try {
    const parts=new Intl.DateTimeFormat('en-US',{weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:pref.timeZone||'America/Sao_Paulo'}).formatToParts(date);
    const part=t=>parts.find(p=>p.type===t)?.value;
    const day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(part('weekday'));
    const current=Number(part('hour'))*60+Number(part('minute'));
    if(start<end)return pref.days.includes(day)&&current>=start&&current<end;
    return (current>=start&&pref.days.includes(day))||(current<end&&pref.days.includes((day+6)%7));
  } catch {return false;}
}
