import {parseEscrow} from '../worker/index.js';
import {writeFile} from 'node:fs/promises';
const program='LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn';
const mints={BONK:'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',PCT:'5kaXfQUep7LDEueG5emg2EwFyD6PaBCh2PRq3vcTpump',YE:'HF9q2my2WfM7HP8k7s2sX8fGrgcQvjbrsqCTZCW4pump'};
const now=Math.floor(Date.now()/1000),horizons=[86400,7*86400,30*86400];
async function rpc(url,method,params){const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(j.error)throw Error(j.error.message);return j.result;}
const rpcURL='https://api.mainnet-beta.solana.com';
const results=[];
for(const [symbol,mint] of Object.entries(mints)){
 let row={symbol,mint,asOf:new Date(now*1000).toISOString(),program};
 try{
 const m=await rpc('https://solana-rpc.publicnode.com','getAccountInfo',[mint,{encoding:'jsonParsed',commitment:'confirmed'}]);
 const info=m?.value?.data?.parsed?.info;if(!info||m?.value?.data?.parsed?.type!=='mint')throw Error('Exact mint unverified');
 const rec=await rpc(rpcURL,'getProgramAccounts',[program,{encoding:'base64',commitment:'confirmed',dataSlice:{offset:0,length:208},filters:[{memcmp:{offset:0,bytes:'hteFiUjrzUz'}},{memcmp:{offset:40,bytes:mint}}]}]);
 if(!Array.isArray(rec))throw Error('RPC result not an array');
 let skipped=0,eligible=0,hard=0,already=0n,still=0n,deltas=horizons.map(()=>0n),receipts=[];
 for(const a of rec){const e=parseEscrow(a.pubkey,a.account,now);if(!e||e.mint!==mint){skipped++;continue;} if(!e.isHard||e.cancelled) continue;hard++; let future=BigInt(e.future),claimable=BigInt(e.claimable||'0');still+=future;already+=claimable;
 if(future>0n){
 eligible++;
 let changes=horizons.map((dt,i)=>{const f=parseEscrow(a.pubkey,a.account,now+dt);if(!f)throw Error('Unable to evaluate horizon');let change=future-BigInt(f.future);deltas[i]+=change;return change.toString()});
 receipts.push({address:e.address,recipient:e.recipient,nowFutureRaw:e.future,claimableRaw:e.claimable,firstUnlock:e.next,cliff:e.cliff,finalUnlock:e.end,deltaRaw:changes});
 }
 }
 let denom=10**info.decimals;const human=x=>Number(x)/denom;
 Object.assign(row,{source:rpcURL,status:skipped?'partial':rec.length?'verified':'verified_empty',accounts:rec.length,skipped,hard,eligible,decimals:info.decimals,supply:info.supply,stillLocked:human(still),alreadyClaimable:human(already),newUnlock24h:human(deltas[0]),newUnlock7d:human(deltas[1]),newUnlock30d:human(deltas[2]),receipts});
 }catch(e){row.status='unavailable';row.error=e.message;}
 results.push(row);const {receipts,...summary}=row;console.log(JSON.stringify(summary));
}
await writeFile('radar-probe-output.json',JSON.stringify(results,null,2));
