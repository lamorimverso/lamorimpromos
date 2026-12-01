import { MarketCatalog } from '@/components/market-catalog';
export const metadata = { title:'Ofertas | lamorim das promoções', description:'Catálogo de ofertas verificadas de tecnologia, games e cultura geek.', robots:{index:false,follow:false} };
export default function OffersPage(){return <MarketCatalog view="offer"/>;}
