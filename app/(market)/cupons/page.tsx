import { MarketCatalog } from '@/components/market-catalog';
export const metadata = { title:'Cupons | lamorim das promoções', description:'Cupons de desconto verificados.', robots:{index:false,follow:false} };
export default function CouponsPage(){return <MarketCatalog view="coupon"/>;}
