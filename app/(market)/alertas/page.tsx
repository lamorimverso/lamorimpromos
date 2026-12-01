import { AlertRulePreview } from '@/components/alert-rule-preview';
export const metadata = { title:'Alertas | Lamorim das Promoções', robots:{index:false,follow:false} };
export default function AlertsPage(){return <><section className="lp-intro"><h1>Alertas de ofertas</h1><p>Prepare as regras do que deseja acompanhar.</p></section><AlertRulePreview/></>;}
