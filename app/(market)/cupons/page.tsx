import { MarketCatalog } from '@/components/market-catalog';
export const metadata = { title:'Cupons | Lamorim das Promoções', description:'Cupons de desconto verificados.', robots:{index:false,follow:false} };
export default function CouponsPage(){return <MarketCatalog view="coupon"/>;}
