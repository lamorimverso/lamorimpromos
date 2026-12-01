import { LinkGenerator } from '@/components/link-generator';
export const metadata = { title:'Gerar link | Lamorim das Promoções', robots:{index:false,follow:false} };
export default function GeneratorPage(){return <><section className="lp-intro"><h1>Gerar link</h1><p>Cole um link de produto. A conversão não garante um desconto adicional.</p></section><div className="lp-generator"><LinkGenerator/></div></>;}
