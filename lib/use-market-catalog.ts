'use client';

import { useEffect, useMemo, useState } from 'react';
import { activeRecords } from '@/lib/catalog';
import { readCatalogFeed, MAX_FEED_AGE_MS } from '@/lib/catalog-feed';
import bundled from '@/data/catalog.json';

export type MarketRecord = { id:string; kind:'offer'|'coupon'; title:string; store:string; category?:string; brand?:string; model?:string; productId?:string; productType?:string; gtin?:string; condition?:'new'; comparisonEligible?:boolean; source:string; state:string; safeToPublish:boolean; url:string; verifiedAt:string; expiresAt:string; priceCents?:number; previousPriceCents?:number; discountCents?:number; discountPercent?:number; minPurchaseCents?:number; benefit?:string; code?:string; automatic?:boolean; conditions?:string; imageUrl?:string };
type Snapshot = { records: MarketRecord[]; generatedAt:number };
type Status = 'bundled'|'loading'|'ready'|'unavailable';
const configured=process.env.NEXT_PUBLIC_LAMORIMPROMOS_CATALOG_URL?.trim()||'';

function getEndpoint(){
  const url=new URL(configured);
  const local=process.env.NODE_ENV!=='production'&&url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname);
  if((url.protocol!=='https:'&&!local)||url.username||url.password||url.hash)throw new Error('Invalid catalog endpoint');
  return url.href;
}

export function useMarketCatalog(){
  const [now,setNow]=useState(0);
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const [status,setStatus]=useState<Status>(configured?'loading':'bundled');
  useEffect(()=>{
    const tick=()=>setNow(Date.now());
    tick();
    const interval=window.setInterval(tick,30000);
    window.addEventListener('focus',tick);
    return()=>{window.clearInterval(interval);window.removeEventListener('focus',tick);};
  },[]);
  useEffect(()=>{
    if(!configured)return;
    let stopped=false;
    let timer:number|undefined;
    let controller:AbortController|undefined;
    async function refresh(){
      controller=new AbortController();
      const timeout=window.setTimeout(()=>controller?.abort(),8000);
      try{
        const response=await fetch(getEndpoint(),{signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error',headers:{Accept:'application/json'}});
        if(!response.ok)throw new Error('Catalog unavailable');
        const value=await response.json();
        const observed=Date.now();
        const records=readCatalogFeed(value,observed) as MarketRecord[];
        if(!stopped){setNow(observed);setSnapshot({records,generatedAt:Date.parse(value.generatedAt)});setStatus('ready');}
      }catch{
        if(!stopped){setSnapshot(null);setStatus('unavailable');}
      }finally{
        window.clearTimeout(timeout);
        if(!stopped)timer=window.setTimeout(refresh,60000);
      }
    }
    void refresh();
    return()=>{stopped=true;if(timer!==undefined)window.clearTimeout(timer);controller?.abort();};
  },[]);
  const expired=status==='ready'&&(!snapshot||now-snapshot.generatedAt>MAX_FEED_AGE_MS);
  const effectiveStatus:Status=expired?'unavailable':status;
  const records=useMemo(()=>{
    if(!now)return [];
    if(effectiveStatus==='ready'&&snapshot)return activeRecords(snapshot.records,now) as MarketRecord[];
    if(effectiveStatus==='bundled')return activeRecords(bundled,now) as MarketRecord[];
    return [];
  },[now,snapshot,effectiveStatus]);
  return {records,status:effectiveStatus};
}
