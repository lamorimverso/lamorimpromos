'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { compareOffers } from '@/lib/price-comparison';
import { useMarketCatalog, type MarketRecord } from '@/lib/use-market-catalog';

type Group={gtin:string;title:string;offers:MarketRecord[]};
const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const date=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});

export function PriceComparison(){
  const {records,status}=useMarketCatalog();
  const [query,setQuery]=useState('');
  const groups=useMemo(()=>compareOffers(records,{query,now:Date.now()}) as Group[],[records,query]);
  return <>
    <section className="lp-intro lp-catalog-intro"><h1>Comparar preços</h1><p>Mesmo produto, preços em lojas diferentes.</p></section>
    <label className="lp-search"><span className="lp-sr">Buscar produto para comparar</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Produto ou código GTIN" /></label>
    <div className="lp-catalog-toolbar"><p role="status">{status==='loading'?'Carregando catálogo…':status==='unavailable'?'Catálogo temporariamente indisponível':groups.length+' comparações disponíveis'}</p></div>
    {groups.length ? <div className="lp-compare-groups">
      {groups.map(group=><section key={group.gtin} className="lp-item lp-comparison-group">
        <header className="lp-comparison-heading"><h2>{group.title}</h2><p>GTIN {group.gtin} · {group.offers.length} lojas</p></header>
        {group.offers.map(offer=><div className="lp-compare-row" key={offer.id}>
          <div><strong>{offer.store}</strong><p className="lp-meta">Verificado em {date.format(new Date(offer.verifiedAt))}</p>
            {offer.conditions?<details className="lp-details"><summary>Condições</summary><p>{offer.conditions}</p></details>:null}
          </div>
          <div className="lp-price">{money.format((offer.priceCents??0)/100)}</div>
          <a className="lp-primary" href={offer.url} target="_blank" rel="sponsored noopener noreferrer">Ver oferta</a>
        </div>)}
        <p className="lp-meta">Preços anunciados; confira o frete e as condições na loja.</p>
      </section>)}
    </div>:<section className="lp-empty"><h2>{status==='loading'?'Carregando catálogo':status==='unavailable'?'Não foi possível atualizar o catálogo':query?'Nenhuma comparação encontrada':'Nenhum produto disponível para comparação'}</h2>
      <p>{status==='loading'?'Buscando ofertas verificadas.':status==='unavailable'?'Os dados indisponíveis não serão exibidos.':query?'Tente outro produto ou GTIN.':'Só comparamos produtos identificados e verificados em duas ou mais lojas.'}</p>
      <Link className="lp-secondary-link" href="/ofertas">Ver ofertas</Link>
    </section>}
  </>;
}
