import { MarketCatalog } from '@/components/market-catalog';
export const metadata = { title:'Ofertas | Lamorim das Promoções', description:'Catálogo de ofertas verificadas de tecnologia, games e cultura geek.', robots:{index:false,follow:false} };
export default function OffersPage(){return <MarketCatalog view="offer"/>;}
