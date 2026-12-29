// Experimental read-only math. Never infer a release from the remaining balance.
// Source states: verified, verified_empty, partial, unavailable.
// 'newly claimable' excludes all balances already claimable at the reference time.
export function summarizeForecast(records,parse,now,horizons=[86400,604800,2592000]){
 const seen=new Set(), totals=horizons.map(()=>0n);let count=0,unsupported=0,future=0n,already=0n,rows=[];
 for(const a of records){
  if(seen.has(a.pubkey))continue;seen.add(a.pubkey);
  const e=parse(a.pubkey,a.account,now);
  if(!e){unsupported++;continue;}
  if(!e.isHard||e.cancelled)continue;
  count++;
  let remaining=BigInt(e.future);future+=remaining;already+=BigInt(e.claimable||'0');
  if(remaining===0n)continue;
  const deltas=horizons.map((h,i)=>{const f=parse(a.pubkey,a.account,now+h);if(!f)throw Error('Unresolved horizon');const delta=remaining-BigInt(f.future);if(delta<0n||delta>remaining)throw Error('Invalid projected unlock');totals[i]+=delta;return delta.toString()});
  rows.push({escrow:e.address,mint:e.mint,recipient:e.recipient,remainingRaw:e.future,alreadyClaimableRaw:e.claimable,deltaRaw:deltas});
 }
 return {at:now,sourceStatus:unsupported?'partial':records.length?'verified':'verified_empty',count,unsupported,remainingRaw:String(future),alreadyClaimableRaw:String(already),newlyClaimableRaw:totals.map(String),rows};
}
export function mergeObservation(history,entry){
 if(!['verified','verified_empty','partial'].includes(entry.sourceStatus))return {history:[...history],current:history.at(-1)??null,refreshStatus:'unavailable'};
 // A partial scan is displayable, but cannot replace a complete prior observation
 // when computing change history. Duplicate timestamp is not a new observation.
 if(entry.sourceStatus==='partial')return {history:[...history],current:entry,refreshStatus:'partial'};
 const next=[...history.filter(x=>x.at!==entry.at),entry].sort((a,b)=>a.at-b.at).slice(-90);
 return {history:next,current:entry,refreshStatus:entry.sourceStatus};
}
