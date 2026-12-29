// Rosy Sage V16.4: presentation computations only. Does not persist or sync data.
export const isPostedSpend=t=>Boolean(t?.date)&&(!t.scheduled||t.paid)&&!['Income','Transfer'].includes(t.type)&&Number(t.amount)>0;
export function explorerRows(rows,month){return rows.filter(t=>isPostedSpend(t)&&t.date.startsWith(month));}
export function explorerGroups(rows,classify){const by=new Map();for(const raw of rows){const t=classify(raw);const name=String(t.category||t.type||'Unassigned');const sub=String(t.subcategory||'Unassigned');const val=Math.round(Number(t.amount||0)*100);if(!Number.isFinite(val)||val<=0)continue;let cat=by.get(name);if(!cat){cat={name,value:0,count:0,subcategories:new Map(),entries:[]};by.set(name,cat)}cat.value+=val;cat.count++;cat.entries.push(raw);let grp=cat.subcategories.get(sub);if(!grp){grp={name:sub,value:0,count:0,entries:[]};cat.subcategories.set(sub,grp)}grp.value+=val;grp.count++;grp.entries.push(raw)}return [...by.values()].sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name)).map(c=>({...c,subcategories:[...c.subcategories.values()].sort((a,b)=>b.value-a.value)}));}
export function previousMonth(month){const [y,m]=month.split('-').map(Number);return m===1?`${y-1}-12`:`${y}-${String(m-1).padStart(2,'0')}`;}
export function wealthSummary(items,snapshots,{owner='Combined',today=new Date().toISOString().slice(0,10),staleDays=90}={}){
 const rows=items.filter(x=>owner==='Combined'||x.owner===owner),total=rows.reduce((s,x)=>s+Number(x.value||0),0);const groups=new Map();for(const a of rows){const cat=a.category||'Other Assets';groups.set(cat,(groups.get(cat)||0)+Number(a.value||0))}
 const snaps=[...snapshots].filter(x=>owner==='Combined'||!x.owner||x.owner===owner).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.date||'')&&Number.isFinite(Number(x.value))).sort((a,b)=>a.date.localeCompare(b.date));
 const stale=rows.filter(x=>{if(!x.date)return true;let d=Date.parse(`${x.date}T12:00:00Z`),now=Date.parse(`${today}T12:00:00Z`);return !Number.isFinite(d)||!Number.isFinite(now)||(now-d)/86400000>staleDays});
 const duplicateNames=rows.filter((x,i)=>rows.findIndex(y=>String(y.name||'').toLowerCase()===String(x.name||'').toLowerCase()&&String(y.owner||'')===String(x.owner||''))!==i);
 return {rows,total,groups:[...groups].map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value),snapshots:snaps,stale,duplicateNames};
}
