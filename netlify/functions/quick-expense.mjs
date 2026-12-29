import {timingSafeEqual} from 'node:crypto';
import {requestGoogle} from './sync.mjs';
import {replay} from '../../finance-mobile-app/sync-core.mjs';
import {makeQuickExpense,listOptions,matchingManualExpense,QuickValidationError} from '../../finance-mobile-app/quick-expense-v163.mjs';
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
const equals=(a,b)=>{const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&timingSafeEqual(x,y)};
function stateFromJournal(rows){const ops=[];for(const r of rows){if(!r||r.length<5)continue;try{const body=JSON.parse(r[4]);ops.push({id:r[0],at:r[1],device:r[2],key:r[3],value:body.value,deleted:!!body.deleted})}catch{/* Ignore malformed historical rows, never mutate them. */}}
 // A missing bootstrap must not seed fake account/category data for finance writes.
 if(!ops.some(o=>o.key==='__bootstrap'))throw new Error('Cloud baseline missing. Quick Expense disabled until the cloud ledger is healthy.');
 return replay({},ops);
}
export default async function handler(request){
 if(!['GET','POST'].includes(request.method))return reply({error:'GET or POST required'},405);
 const secret=process.env.ROSY_QUICK_EXPENSE_KEY||'';
 if(secret.length<32||!equals(request.headers.get('x-rosy-quick-key'),secret))return reply({error:'Unauthorized quick-entry request'},401);
 if(!process.env.GOOGLE_SPREADSHEET_ID)return reply({error:'Google Sheets is not configured'},503);
 try{
  let payload=null;
  if(request.method==='POST'){
   const body=await request.text();if(body.length>2200)return reply({error:'Request too large'},413);
   try{payload=JSON.parse(body)}catch{return reply({error:'Invalid JSON'},400)}
  }
  const data=await requestGoogle(encodeURIComponent('Events!A2:E'));
  const state=stateFromJournal(data.values||[]);
  if(request.method==='GET')return reply({ok:true,...listOptions(state),message:'Setup only: this endpoint does not reveal balances or transactions.'});
  const expense=makeQuickExpense(payload,state);
  const exists=(state.transactions||[]).find(x=>x.id===expense.id);
  if(exists)return reply({ok:true,duplicate:true,transactionId:expense.id,message:'Already recorded; no new expense created.'});
  const matched=matchingManualExpense(state.transactions,expense);
  if(matched&&payload.allowSimilar!==true)return reply({error:'Possible duplicate of an existing expense. Review Activity before retrying. If it is a separate purchase, confirm separately with allowSimilar=true.',conflict:'similar_transaction'},409);
  // Operation and transaction IDs are deterministic for each Shortcut UUID.
  // Even concurrent retries with the same UUID produce one effective transaction in replay.
  const event={id:'quick-op-'+expense.quickRequestId,at:new Date().toISOString(),device:'apple-shortcuts-v16.3',key:'item/transactions/'+encodeURIComponent(expense.id),value:expense,deleted:false};
  const row=[event.id,event.at,event.device,event.key,JSON.stringify({value:expense,deleted:false})];
  await requestGoogle(encodeURIComponent('Events!A:E')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS','POST',{majorDimension:'ROWS',values:[row]});
  return reply({ok:true,created:true,transactionId:expense.id,amount:expense.amount,message:'Expense recorded. Both iPhones will see it after Sync now.'},201);
 }catch(error){
  if(error instanceof QuickValidationError)return reply({error:error.message},error.status);
  console.error('Quick Expense processing error:',error.message);
  return reply({error:'Could not confirm save. Do not regenerate the request ID; retry the same request after checking Activity.'},503);
 }
}
export const config={path:'/api/quick-expense'};
