'use client';
import { useState, type FormEvent } from 'react';
import { parseAlertQuery, matchesAlert } from '@/lib/alert-rules';
import { useMarketCatalog } from '@/lib/use-market-catalog';
type Rule = { required:string[]; excluded:string[] };
export function AlertRulePreview() {
  const {records,status}=useMarketCatalog();
  const [query,setQuery]=useState('');
  const [maxPrice,setMaxPrice]=useState('');
  const [rules,setRules]=useState<Rule[]>([]);
  const [count,setCount]=useState<number|null>(null);
  const [error,setError]=useState('');
  function clear(){setRules([]);setCount(null);setError('');}
  function check(event:FormEvent<HTMLFormElement>){
    event.preventDefault();clear();
    try{
      const price=maxPrice===''?null:Math.round(Number(maxPrice)*100);
      if(price!==null&&(!Number.isSafeInteger(price)||price<0))throw new Error('Informe um preço máximo válido.');
      const parsed=parseAlertQuery(query);
      const now=Date.now();
      setRules(parsed);
      setCount(status==='ready'||(status==='bundled'&&records.length>0) ? records.filter(item=>parsed.some(rule=>matchesAlert(rule,item,{maxPriceCents:price},now))).length : null);
    }catch(e){setError(e instanceof Error?e.message:'Regra inválida.');}
  }
  return <section className="lp-generator lp-alert-preview" aria-label="Validador de regras">
    <p className="lp-alert-notice">Homologação: este validador não cria inscrições nem envia notificações. O serviço de alertas ainda precisa ser conectado.</p>
    <form onSubmit={check}>
      <label>O que você procura?<input value={query} maxLength={300} placeholder="Ex.: notebook +rtx -usado" onChange={e=>{setQuery(e.target.value);clear();}} required/></label>
      <details className="lp-details"><summary>Filtros avançados</summary><label>Preço máximo (R$)<input type="number" min="0" step="0.01" value={maxPrice} onChange={e=>{setMaxPrice(e.target.value);clear();}}/></label></details>
      <button className="lp-primary" type="submit">Testar regra</button>
    </form>
    {error?<p role="alert">{error}</p>:null}
    {rules.length>0?<div role="status"><strong>Regra válida · {count===null?'fonte de ofertas ainda indisponível':`${count} correspondências no catálogo no momento do teste`}</strong><ul>{rules.map((rule,i)=><li key={i}>Obrigatórios: {rule.required.join(', ')}{rule.excluded.length?' · Excluir: '+rule.excluded.join(', '):''}</li>)}</ul><p>Não há acompanhamento contínuo nem entrega de notificações nesta versão.</p></div>:null}
    <details className="lp-details"><summary>Como escrever a regra</summary><p>Use espaços para exigir palavras inteiras, + para incluir, - para excluir, aspas para frases e vírgulas para separar até cinco regras.</p></details>
  </section>;
}
