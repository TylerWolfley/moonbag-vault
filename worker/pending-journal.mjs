// Native signing candidate, not wired to production. No broadcast or signing code.
// Solana retry guide: do not authorize a replacement until the earlier lifetime
// has expired and the expected escrow / signature have been reconciled.
import {PublicKey} from '@solana/web3.js';
const NETWORK='mainnet-beta', PROGRAM='LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn';
const PREFIX='moonbag:pending:v1:';
const signaturePattern=/^[1-9A-HJ-NP-Za-km-z]{80,90}$/;
const checkedAddress=a=>new PublicKey(a).toBase58();
const terminal=new Set(['confirmed','failed-finalized','expired-unlanded','declined']);
export function validateIntent(i){
 if(i.network!==NETWORK||!['lock','claim'].includes(i.kind)||!Number.isSafeInteger(i.lastValidBlockHeight)||i.lastValidBlockHeight<=0||!/^\d+$/.test(i.raw)||BigInt(i.raw)<=0n)throw Error('Malformed transaction intent');
 for(const k of ['wallet','mint','escrow','blockhash'])checkedAddress(i[k]);
 if(i.kind==='lock'&&(!Number.isSafeInteger(i.unlock)||i.unlock<=0))throw Error('Missing unlock');
 if(i.kind==='claim'&&(!/^\d+$/.test(i.claimedBefore??'')))throw Error('Missing prior claim amount');
 return Object.freeze({network:NETWORK,kind:i.kind,wallet:i.wallet,mint:i.mint,escrow:i.escrow,raw:i.raw,unlock:i.unlock??null,claimedBefore:i.claimedBefore??null,blockhash:i.blockhash,lastValidBlockHeight:i.lastValidBlockHeight});
}
export function journal(storage,wallet){
 const key=PREFIX+checkedAddress(wallet);
 function read(){const s=storage.getItem(key);if(s===null)return null;try{const r=JSON.parse(s);if(r.intent.wallet!==wallet)throw Error();validateIntent(r.intent);if(typeof r.state!=='string')throw Error();return r}catch{throw Error('Recovery record unreadable; do not initiate another lock.');}}
 function save(r){storage.setItem(key,JSON.stringify(r));if(storage.getItem(key)!==JSON.stringify(r))throw Error('Unable to persist recovery record. No new transaction may be authorized.');return r}
 return {read,begin(intent){
  const i=validateIntent(intent),old=read();if(i.wallet!==wallet||old&&!terminal.has(old.state))throw Error('Prior attempt is not reconciled');
  return save({intent:i,signature:null,state:'awaiting-approval',updatedAt:Date.now()});
 },decline(){const r=read();if(!r||r.state!=='awaiting-approval'||r.signature)throw Error('Cannot mark as declined after signing');return save({...r,state:'declined',updatedAt:Date.now()})},
 signed(signature){const r=read();if(!r||r.state!=='awaiting-approval'||r.signature||!signaturePattern.test(signature))throw Error('Unexpected signature');return save({...r,signature,state:'signed-pending',updatedAt:Date.now()})},
 // Call prior to relaying the signed bytes. If save fails, never broadcast.
 submitted(){const r=read();if(!r?.signature||r.state!=='signed-pending')throw Error('No signed pending transaction');return save({...r,state:'submitted',updatedAt:Date.now()})},
 apply(result){const r=read();if(!r||terminal.has(r.state))throw Error('No unresolved operation');if(!['pending','not-verified','confirmed','failed-finalized','expired-unlanded'].includes(result.state))throw Error('Invalid reconciliation');if(!r.signature&&['confirmed','failed-finalized'].includes(result.state))throw Error('Signature required for confirmation');return save({...r,state:result.state,reason:result.reason,receipt:result.receipt??null,updatedAt:Date.now()})}
 };
}
const matchingEscrow=(i,e)=>!!e&&e.owner===PROGRAM&&e.address===i.escrow&&e.mint===i.mint&&e.recipient===i.wallet&&e.isHard===true&&!e.cancelled;
export async function reconcile(record,readChain){
 const i=validateIntent(record.intent);
 // readChain must supply a finalized, uncached escrow read and a finalized block height,
 // and getSignatureStatuses(searchTransactionHistory:true), from the declared network.
 // For expiration after a broadcast, a second independent RPC agreeing is required.
 try{
  const x=await readChain(i,record.signature);
  if(x.network!==NETWORK||!x.finalizedRead||!Number.isSafeInteger(x.blockHeight))return {state:'not-verified',reason:'No reliable finalized chain evidence'};
  const e=x.escrow;
  const matches=matchingEscrow(i,e);
  const effect=i.kind==='lock'?matches&&e.cliff===i.unlock&&e.total===i.raw:matches&&BigInt(e.claimed)>=BigInt(i.claimedBefore)+BigInt(i.raw);
  if(x.status?.confirmationStatus==='finalized'){
   if(x.status.err)return {state:'failed-finalized',reason:'Finalized transaction failed; no resubmit automatically'};
   if(effect)return {state:'confirmed',reason:'Finalized signature and decoded escrow agree',receipt:{signature:record.signature,escrow:i.escrow,mint:e.mint,recipient:e.recipient,unlock:e.cliff,total:e.total,claimed:e.claimed}};
   return {state:'not-verified',reason:'Finalized signature, but expected escrow state not verified'};
  }
  if(effect)return {state:'not-verified',reason:'Expected on-chain effect exists; do not attempt another signature'};
  if(x.status||x.blockHeight<=i.lastValidBlockHeight)return {state:'pending',reason:'Original transaction may still land'};
  // If the wallet returned no signature, never guess whether a wallet/provider
  // broadcast; require the same authoritative absence checks.
  const absent=i.kind==='lock'?e===null:matches&&BigInt(e.claimed)===BigInt(i.claimedBefore);
  if(absent&&x.secondRpcAgrees===true)return {state:'expired-unlanded',reason:'Finalized height past expiry, signature absent and escrow unchanged on two independent sources'};
  return {state:'not-verified',reason:'Unable to rule out original transaction; no replacement allowed'};
 }catch{return {state:'not-verified',reason:'RPC or escrow verification unavailable; no replacement allowed'}}
}
export function mayStartNew(record){return record===null||terminal.has(record.state)}
