import {toPaise,accountMovementsThrough} from './engine.mjs';
const OUTFLOWS=new Set(['Expenses','Bills','Subscriptions','Debts']);
export function searchExpenses(state,query='',{limit=200}={}){
 const years=[new Date().getFullYear(),...(state.transactions||[]).map(t=>Number(String(t.date||'').slice(0,4))),...(state.recurring||[]).flatMap(r=>(r.paidDates||[]).map(d=>Number(String(d).slice(0,4))))].filter(y=>Number.isInteger(y)&&y>1900);
 const lastYear=Math.max(...years);
 const entries=accountMovementsThrough(state,lastYear).filter(t=>OUTFLOWS.has(t.type));
 const needles=String(query||'').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 const accountNames=new Map((state.accounts||[]).map(a=>[a.id,String(a.name||'')]));
 const results=entries.filter(t=>{
  const haystack=[t.date,t.note,t.type,t.category,t.subcategory,t.spender,t.distribution,accountNames.get(t.from),String(t.amount||''),String(toPaise(t.amount)/100)].join(' ').toLocaleLowerCase();
  return needles.every(q=>haystack.includes(q));
 }).sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.id).localeCompare(String(a.id)));
 return {count:results.length,rows:results.slice(0,Math.max(1,limit))};
}
