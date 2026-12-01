/** Public catalog validation. The publisher must establish provenance and affiliate ownership before exporting records. */
export const CATEGORIES = Object.freeze([
  ['celulares-tablets','Celulares e tablets'], ['pc-gamer','PC gamer e componentes'],
  ['consoles-jogos','Consoles e jogos'], ['gift-cards','Gift cards e serviços digitais'],
  ['casa-inteligente','Casa inteligente'], ['colecionaveis','Colecionáveis e produtos geek'],
  ['tvs-monitores','TVs e monitores'], ['perifericos','Periféricos e acessórios'], ['cadeiras-mesas','Cadeiras e mesas'],
]);
export function normalizeText(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
}
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const money = value => Number.isSafeInteger(value) && value >= 0;
function safeHttps(value) {
  if (!nonempty(value)) return false;
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password; }
  catch { return false; }
}
export function activeRecords(records, now = Date.now()) {
  if (!Array.isArray(records) || !Number.isFinite(now)) return [];
  const seen = new Set();
  return records.filter(r => {
    if (!r || !['offer','coupon'].includes(r.kind) || !nonempty(r.id) || seen.has(r.id) ||
        !nonempty(r.title) || !nonempty(r.store) || !nonempty(r.source) || r.state !== 'active' ||
        r.safeToPublish !== true || !safeHttps(r.url)) return false;
    const verified = Date.parse(r.verifiedAt), expires = Date.parse(r.expiresAt);
    if (!Number.isFinite(verified) || !Number.isFinite(expires) || verified > now || expires <= now || expires <= verified) return false;
    if (r.kind === 'offer' && (!money(r.priceCents) || !nonempty(r.productId) || !CATEGORIES.some(([key]) => key === r.category))) return false;
    if (r.kind === 'coupon' && (!nonempty(r.benefit) || (r.automatic !== true && !nonempty(r.code)))) return false;
    seen.add(r.id); return true;
  });
}
export function filterRecords(records, filters = {}) {
  const words = normalizeText(filters.query).split(/\s+/).filter(Boolean);
  const result = records.filter(r => {
    const text = normalizeText([r.title,r.store,r.category,r.brand,r.model,r.code,r.benefit].filter(Boolean).join(' '));
    return (!filters.kind || r.kind === filters.kind) && (!filters.store || r.store === filters.store) &&
      (!filters.category || r.category === filters.category) && words.every(w => text.includes(w)) &&
      (filters.maxPriceCents == null || (money(r.priceCents) && r.priceCents <= filters.maxPriceCents)) &&
      (filters.minPriceCents == null || (money(r.priceCents) && r.priceCents >= filters.minPriceCents));
  });
  return result.sort((a,b) => {
    if (filters.sort === 'price-asc' && money(a.priceCents) && money(b.priceCents)) return a.priceCents-b.priceCents;
    if (filters.sort === 'price-desc' && money(a.priceCents) && money(b.priceCents)) return b.priceCents-a.priceCents;
    return Date.parse(b.verifiedAt)-Date.parse(a.verifiedAt);
  });
}
