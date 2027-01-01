// V16.6 unified, read-only search across recorded finance entities. No account or cloud writes.
import {accountMovementsThrough, toPaise} from './engine.mjs';
const SOURCES=[
 ['transactions','Transactions','Activity'],['recurring','Schedules','Plan'],
 ['accounts','Accounts','Wealth'],['budgets','Budgets','Budget'],
 ['funds','Savings goals','Wealth'],['contributions','Contributions','Wealth'],
 ['debts','Debts','Wealth'],['assets','Other assets','Wealth'],
 ['investments','Investment plans','Wealth'],['portfolioHoldings','Holdings','Investments'],
 ['portfolioTrades','Trades','Investments'],['portfolioSips','SIP plans','Investments'],
 ['portfolioSnapshots','Portfolio valuations','Investments'],
 ['wealthItems','Wealth assets','Wealth'],['wealthSnapshots','Wealth history','Wealth'],
 ['smsInbox','SMS Inbox','Activity'],['categoryBudgets','Category budgets','Plan'],
 ['paychecks','Paycheck plans','Plan'],['netWorthSnapshots','Net worth history','Wealth']
];
export const SEARCH_SCOPES=['All',...SOURCES.map(x=>x[1])];
const moneyFields=['amount','value','balance','opening','monthly','goal','initial','price'];
function human(v){if(v===null||v===undefined)return '';if(typeof v==='object')return Object.values(v).map(human).join(' ');return String(v)}
function recordTitle(record,source){
 if(source==='Transactions')return record.note||record.subcategory||record.category||record.type||'Transaction';
 if(source==='Trades')return record.ref||record.kind||'Portfolio trade';
 if(source==='SMS Inbox')return record.merchant||record.sender||'Bank alert';
 return record.name||record.title||record.category||record.subcategory||record.type||record.kind||record.note||source;
}
function recordDate(r){return String(r.date||r.start||r.month||r.priceDate||r.updatedAt||r.createdAt||'')}
function recordAmount(r){for(const field of moneyFields){if(r[field]!==undefined&&r[field]!==null&&r[field]!=='')return Number(r[field])}return null}
export function searchAllRecords(state,query='',{scope='All',limit=200}={}){
 const accounts=new Map((state.accounts||[]).map(a=>[a.id,a.name]));
 const holdings=new Map((state.portfolioHoldings||[]).map(h=>[h.id,h.name]));
 const results=[];
 const add=(r,source,section,collection,overrides={})=>{
  const title=String(overrides.title||recordTitle(r,source));
  const date=recordDate(r);
  const amount=recordAmount(r);
  const linked=[r.from,r.to,r.bankAccountId].map(k=>accounts.get(k)||'').filter(Boolean);
  const holding=holdings.get(r.holdingId)||'';
  const fields=[source,section,collection,title,...linked,holding,...Object.entries(r).filter(([k])=>!['text','rawText','smsText','secret','token'].includes(k)).map(([k,v])=>[k,human(v)].join(' '))];
  // Search merchant/reference and SMS metadata, never display raw banking SMS content.
  const haystack=fields.join(' ').toLocaleLowerCase();
  const result={id:String(r.id||''),source,section,collection,date,title,amount,
   detail:[r.type,r.category,r.subcategory,r.owner,r.kind,r.status,holding,...linked].filter(Boolean).join(' · '),
   scheduled:!!overrides.scheduled,editable:!overrides.scheduled&&!!r.id};
  Object.assign(result,overrides);
  const terms=String(query).trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if((scope==='All'||scope===source)&&terms.every(term=>haystack.includes(term)))results.push(result);
 };
 for(const [collection,source,section] of SOURCES){
  if(collection==='transactions')continue;
  for(const record of (state[collection]||[])){
   if(!record||typeof record!=='object')continue;
   add(record,source,section,collection);
  }
 }
 // Actual transaction ledger, including income, transfers, savings, bills and expenses.
 // Paid recurring occurrences are included once as transactions, separate from their rule definition.
 const years=[new Date().getFullYear(),...(state.transactions||[]).map(t=>Number(String(t.date||'').slice(0,4))),...(state.recurring||[]).map(r=>Number(String(r.start||'').slice(0,4)))].filter(y=>y>=1900&&y<=2200);
 const endYear=Math.max(...years);
 for(const transaction of accountMovementsThrough(state,endYear)){
  add(transaction,'Transactions','Activity','transactions',transaction.scheduled?{scheduled:true,editable:false,title:transaction.note||transaction.subcategory||transaction.type||'Paid recurring'}:{});
 }
 results.sort((a,b)=>b.date.localeCompare(a.date)||a.source.localeCompare(b.source)||a.title.localeCompare(b.title));
 return {count:results.length,rows:results.slice(0,Math.max(1,limit)),sources:SEARCH_SCOPES};
}
