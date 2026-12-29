// V16.3. Pure validation and construction of expenses submitted from Apple Shortcuts.
// No browser state or secrets are present here.
export const QUICK_MAX_AMOUNT=1000000;
export const EXPENSE_TYPES=new Set(['Expenses','Bills','Subscriptions','Debts']);
const trim=(v,n=120)=>typeof v==='string'?v.trim().slice(0,n):'';
const dateISO=(value)=>{if(typeof value!=='string'||!/^(\d{4})-(\d{2})-(\d{2})$/.test(value))return false;const d=new Date(value+'T12:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value};
const todayIndia=()=>{const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());let v={};for(const p of parts)v[p.type]=p.value;return `${v.year}-${v.month}-${v.day}`};
export class QuickValidationError extends Error{constructor(message,status=422){super(message);this.status=status}}
export function listOptions(state){return {
 categories:(state.taxonomy||[]).filter(x=>EXPENSE_TYPES.has(x.category)).map(x=>({id:x.id,name:x.name,category:x.category})),
 accounts:(state.accounts||[]).map(a=>({id:a.id,name:a.name,type:a.type}))
};}
function resolve(items,query,label){if(!query)return null;const v=trim(query,150);const matches=items.filter(x=>x.id===v||x.name.trim().toLocaleLowerCase('en')===v.toLocaleLowerCase('en'));if(matches.length!==1)throw new QuickValidationError(matches.length?`Multiple ${label} matches. Use the unique ID from /api/quick-expense GET.`:`${label} was not found. Check the exact name under Rosy Sage settings.`);return matches[0]}
export function makeQuickExpense(raw,state){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new QuickValidationError('Expected JSON object',400);
 const {requestId,amount}=raw;
 if(typeof requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId))throw new QuickValidationError('requestId must be a UUID generated once for this expense');
 if((typeof amount!=='number'&&typeof amount!=='string')||amount===''||!Number.isFinite(Number(amount))||Number(amount)<=0||Number(amount)>QUICK_MAX_AMOUNT||Math.round(Number(amount)*100)/100!==Number(amount))throw new QuickValidationError('Amount must be positive INR with up to two decimal places');
 const date=raw.date===undefined||raw.date===''?todayIndia():raw.date;
 if(!dateISO(date))throw new QuickValidationError('Date must be YYYY-MM-DD');
 const sub=resolve((state.taxonomy||[]).filter(x=>EXPENSE_TYPES.has(x.category)),raw.subcategoryId||raw.subcategory,'Expense subcategory');
 if(!sub)throw new QuickValidationError('Select a valid subcategory, e.g. Groceries or Food');
 const account=resolve(state.accounts||[],raw.accountId||raw.account,'Payment account');
 const distribution=trim(raw.distribution,20);
 if(!['','Need','Want','Savings'].includes(distribution))throw new QuickValidationError('Needs/Wants/Savings must be Need, Want, Savings or blank');
 const note=trim(raw.note,300);
 if(!note)throw new QuickValidationError('Enter a short merchant or expense description');
 const id='quick-'+requestId.toLowerCase();
 return {id,type:sub.category,category:sub.category,subcategoryId:sub.id,subcategory:sub.name,
  date,amount:Number(amount),from:account?.id||'',to:'',distribution,spender:trim(raw.spender,60),note,
  source:'shortcut-quick-expense',quickRequestId:requestId.toLowerCase()};
}
export function matchingManualExpense(existing,candidate){return (existing||[]).find(x=>x.id!==candidate.id&&x.date===candidate.date&&x.from===candidate.from&&x.from!==''&&Math.round(Number(x.amount)*100)===Math.round(candidate.amount*100)&&String(x.note||'').trim().toLocaleLowerCase('en')===candidate.note.toLocaleLowerCase('en')&&x.type===candidate.type)||null;}
