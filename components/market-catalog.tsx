'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CATEGORIES, filterRecords } from '@/lib/catalog';
import { useMarketCatalog } from '@/lib/use-market-catalog';
import { AFFILIATES } from '@/lib/affiliates';


type View = 'offer' | 'coupon';
type Display = 'grid' | 'list';
type RecordItem = { id:string; kind:View; title:string; store:string; category?:string; brand?:string; model?:string; productId?:string; source:string; state:string; safeToPublish:boolean; url:string; verifiedAt:string; expiresAt:string; priceCents?:number; previousPriceCents?:number; benefit?:string; code?:string; automatic?:boolean; conditions?:string; imageUrl?:string };
const currency = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const date = new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
const initialLimit = 24;
function validImage(value?:string) {
  try { const u = new URL(value || ''); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; }
}
function Item({ item }: { item:RecordItem }) {
  const [feedback,setFeedback] = useState('');
  const previous = item.previousPriceCents;
  const price = item.priceCents;
  const savings = item.kind === 'offer' && typeof previous === 'number' && typeof price === 'number' && Number.isSafeInteger(previous) && Number.isSafeInteger(price) && previous > price && price >= 0 ? Math.floor((previous-price)/previous*100) : 0;
  async function copy() {
    if (!item.code) return;
    try { await navigator.clipboard.writeText(item.code); setFeedback('Cupom copiado.'); }
    catch { setFeedback('Selecione e copie o código manualmente.'); }
  }
  return (
    <article className={`lp-item lp-deal-card lp-deal-${item.kind}`}>
      {item.kind === 'offer' ? <div className="lp-deal-media">{validImage(item.imageUrl) ?
        <img className="lp-product-image" src={item.imageUrl} alt="" loading="lazy" width="240" height="160" /> :
        <span className="lp-media-fallback"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg><span>Sem imagem</span></span>}
      </div> : null}
      <div className="lp-deal-body">
        <div className="lp-deal-eyebrow"><span className="lp-store-name">{item.store}</span>{savings>0 ? <span className="lp-saving">-{savings}%</span> : null}</div>
        <h2>{item.title}</h2>
        <div className="lp-deal-value">
          {item.kind === 'offer' && savings>0 ? <p className="lp-previous"><s>{currency.format(previous!/100)}</s></p> : null}
          <div className="lp-price">{item.kind === 'offer' ? currency.format((price ?? 0)/100) : item.benefit}</div>
        </div>
        {item.kind === 'coupon' && item.automatic ? <p className="lp-coupon-mode">Aplicação automática · sem código</p> : item.kind === 'coupon' && item.code ? <code className="lp-coupon-code">{item.code}</code> : null}
        {item.conditions ? <details className="lp-details"><summary>Ver condições</summary><p>{item.conditions}</p></details> : null}
        <p className="lp-meta">Verificado em {date.format(new Date(item.verifiedAt))} · Até {date.format(new Date(item.expiresAt))}</p>
      </div>
      <div className="lp-deal-actions">
        {item.kind === 'coupon' && !item.automatic && item.code ? <><button className="lp-primary" type="button" onClick={copy}>Copiar cupom</button><a className="lp-secondary-link" href={item.url} target="_blank" rel="sponsored noopener noreferrer">Ver na loja</a></> : <a className="lp-primary" href={item.url} target="_blank" rel="sponsored noopener noreferrer">{item.kind === 'offer' ? 'Ver oferta' : 'Ver na loja'}</a>}
        <p className="lp-copy-status" role="status">{feedback}</p>
      </div>
    </article>
  );
}
export function MarketCatalog({ view }: { view:View }) {
  const [display,setDisplay] = useState<Display>(view === 'coupon' ? 'list' : 'grid');
  const [query,setQuery] = useState('');
  const [store,setStore] = useState('');
  const [category,setCategory] = useState('');
  const [sort,setSort] = useState('recent');
  const [maxPrice,setMaxPrice] = useState('');
  const [limit,setLimit] = useState(initialLimit);
  const {records,status} = useMarketCatalog();
  useEffect(() => {
    setStore(new URLSearchParams(window.location.search).get('loja') || '');
    try {
      const saved=localStorage.getItem('lp-catalog-display:'+view);
      if(saved==='grid'||saved==='list')setDisplay(saved);
    } catch {}
  },[view]);
  function changeDisplay(mode:Display) {
    setDisplay(mode);
    try {localStorage.setItem('lp-catalog-display:'+view,mode);} catch {}
  }
  const stores = useMemo(() => [...new Set(records.filter(r => r.kind === view).map(r => r.store))].sort(),[records,view]);
  const results = useMemo(() => filterRecords(records,{kind:view,query,store,category,sort,maxPriceCents:maxPrice === '' ? null : Math.round(Number(maxPrice)*100)}) as RecordItem[],[records,view,query,store,category,sort,maxPrice]);
  function reset() { setQuery('');setStore('');setCategory('');setSort('recent');setMaxPrice('');setLimit(initialLimit); }
  const anyFilters = Boolean(query || store || category || maxPrice || sort !== 'recent');
  return (
    <>
      <section className="lp-intro lp-catalog-intro">
        <p className="lp-kicker">TECNOLOGIA · GAMES · CULTURA GEEK</p>
        <h1>{view === 'offer' ? 'Ofertas' : 'Cupons de desconto'}</h1>
        <p>{view === 'offer' ? 'Economize no que você gosta. Encontre as melhores oportunidades em um só lugar.' : 'Encontre cupons e condições das lojas, sem complicação.'}</p>
      </section>
      <div className="lp-search-row lp-catalog-search">
        <label className="lp-search"><span className="lp-sr">Buscar {view === 'offer' ? 'ofertas' : 'cupons'}</span>
          <input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(initialLimit);}} placeholder={view === 'offer' ? 'Busque produto, marca ou loja' : 'Busque cupom ou loja'} />
        </label>
        <details className="lp-filter-panel">
          <summary>Filtros{anyFilters ? ' · ativos' : ''}</summary>
          <div className="lp-filter-fields">
            <label>Loja<select value={store} onChange={e=>{setStore(e.target.value);setLimit(initialLimit);}}><option value="">Todas</option>{[...new Set([...stores,...(store ? [store] : [])])].map(s=><option key={s}>{s}</option>)}</select></label>
            {view === 'offer' ? <>
              <label>Categoria<select value={category} onChange={e=>{setCategory(e.target.value);setLimit(initialLimit);}}><option value="">Todas</option>{CATEGORIES.map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>
              <label>Preço máximo (R$)<input type="number" min="0" step="0.01" value={maxPrice} onChange={e=>{setMaxPrice(e.target.value);setLimit(initialLimit);}} /></label>
            </> : null}
            <button className="lp-secondary" type="button" onClick={reset}>Limpar filtros</button>
          </div>
        </details>
      </div>
      <div className="lp-catalog-toolbar">
        <p role="status">{status === 'loading' ? 'Carregando catálogo…' : status === 'unavailable' ? 'Catálogo temporariamente indisponível' : `${results.length} ${view === 'offer' ? 'ofertas' : 'cupons'} encontrados`}</p>
        <div className="lp-toolbar-actions">
        {view === 'offer' ? <label className="lp-sort"><span className="lp-sr">Ordenação</span><select value={sort} onChange={e=>{setSort(e.target.value);setLimit(initialLimit);}}><option value="recent">Mais recentes</option><option value="price-asc">Menor preço</option><option value="price-desc">Maior preço</option></select></label> : null}
          <div className="lp-display-toggle" role="group" aria-label="Visualização do catálogo">
            <button type="button" aria-label="Grade" title="Grade" aria-pressed={display==='grid'} onClick={()=>changeDisplay('grid')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></svg><span>Grade</span></button>
            <button type="button" aria-label="Lista compacta" title="Lista compacta" aria-pressed={display==='list'} onClick={()=>changeDisplay('list')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1"/></svg><span>Lista</span></button>
          </div>
        </div>
      </div>
      {view === 'offer' && !category ? <div className="lp-categories" aria-label="Categorias">{CATEGORIES.map(([id,name])=><button key={id} type="button" onClick={()=>{setCategory(id);setLimit(initialLimit);}}>{name}</button>)}</div> : null}
      {anyFilters ? <div className="lp-active-filters" aria-label="Filtros selecionados">
        {store ? <button type="button" onClick={()=>setStore('')}>{store} ×</button> : null}
        {category ? <button type="button" onClick={()=>setCategory('')}>{CATEGORIES.find(([id])=>id===category)?.[1]} ×</button> : null}
        {maxPrice ? <button type="button" onClick={()=>setMaxPrice('')}>Até {currency.format(Number(maxPrice))} ×</button> : null}
        {query ? <button type="button" onClick={()=>setQuery('')}>Busca: {query} ×</button> : null}
        <button type="button" onClick={reset}>Limpar tudo</button>
      </div> : null}
      {results.length ? <div className={display==='grid'?'lp-catalog-grid':'lp-catalog-list'}>{results.slice(0,limit).map(item=><Item key={item.id} item={item}/>)}</div> :
        <section className="lp-empty"><div className="lp-empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 7h16l-1 13H5L4 7Z"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/></svg></div><h2>{status === 'loading' ? 'Carregando catálogo' : status === 'unavailable' ? 'Não foi possível atualizar o catálogo' : anyFilters ? 'Nenhum resultado com esses filtros' : view === 'offer' ? 'Nenhuma oferta validada no catálogo' : 'Nenhum cupom validado no catálogo'}</h2>
          <p>{status === 'loading' ? 'Buscando registros verificados.' : status === 'unavailable' ? 'A próxima atualização tentará restabelecer a conexão. Registros vencidos ou sem confirmação não serão exibidos.' : anyFilters ? 'Altere a busca ou remova os filtros.' : status === 'ready' ? 'Nenhum registro ativo foi encontrado nesta atualização.' : 'O catálogo está sendo preparado para receber ofertas verificadas. Enquanto isso, você pode conhecer as lojas e usar o gerador de links.'}</p>
          {anyFilters ? <button className="lp-secondary" type="button" onClick={reset}>Limpar filtros</button> : <div className="lp-empty-actions"><Link className="lp-primary" href="/lojas">Explorar lojas</Link><Link className="lp-secondary-link" href="/gerar-link">Gerar link</Link></div>}
        </section>}
      {results.length > limit ? <button className="lp-secondary lp-more" type="button" onClick={()=>setLimit(v=>v+initialLimit)}>Carregar mais</button> : null}
    </>
  );
}
export function MarketStores() {
  return <><section className="lp-intro"><h1>Lojas</h1><p>Domínios reconhecidos pelo conversor. Reconhecimento não garante conversão ativa.</p></section><div className="lp-grid lp-store-grid">{AFFILIATES.map(a=><article className="lp-item" key={a.id}><h2>{a.name}</h2><Link className="lp-secondary-link" href={'/ofertas?loja='+encodeURIComponent(a.name)}>Ver ofertas</Link><Link className="lp-secondary-link" href={'/cupons?loja='+encodeURIComponent(a.name)}>Ver cupons</Link></article>)}</div></>;
}
