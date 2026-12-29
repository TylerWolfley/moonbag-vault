import {buildLock,buildClaim,unsignedBase64} from './lock-instructions.mjs';
const $=id=>document.getElementById(id);
const rpcUrls=['https://solana-rpc.publicnode.com','https://api.mainnet-beta.solana.com'];
async function rpc(method,params){let last;
 for(const url of rpcUrls)try{const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('RPC '+r.status);let j=await r.json();if(j.error)throw Error(j.error.message);return j.result}catch(e){last=e}
 throw Error('Live Solana RPC unavailable: '+last?.message);
}
let provider=null,wallet=null;
const show=(s,e=false)=>{const el=$('walletStatus');el.textContent=s;el.className='status '+(e?'error':'');};
function setWallet(w){wallet=w; $('walletConnect').textContent=w?'Disconnect wallet':'Connect wallet'; $('walletPublic').textContent=w||'No wallet connected';if(w){$('recipient').value=w;$('recipient').dispatchEvent(new Event('input'));show('Connected for balance and simulation only. No signature requests.')}else{show('No wallet connected.');$('recipient').value='';$('recipient').dispatchEvent(new Event('input'));}window.dispatchEvent(new Event('moonbag-wallet'));}
$('walletConnect').onclick=async()=>{
 try{if(wallet){await provider?.disconnect?.();setWallet(null);return}
 provider=window.phantom?.solana||window.solflare||window.solana;
 if(!provider?.connect){show('Open this site in a Phantom or Solflare wallet browser to connect. No seed phrase is needed.',true);return}
 const r=await provider.connect();const p=r?.publicKey||provider.publicKey;if(!p)throw Error('No wallet address returned.');
 setWallet(p.toString());provider.on?.('accountChanged',p=>setWallet(p?.toString()||null));provider.on?.('disconnect',()=>setWallet(null));
 }catch(e){show(e.message||'Connection cancelled.',true)}};
async function simulate(tx){const result=await rpc('simulateTransaction',[unsignedBase64(tx),{encoding:'base64',sigVerify:false,replaceRecentBlockhash:true,commitment:'confirmed'}]);if(result.value.err)throw Error('Simulation rejected: '+JSON.stringify(result.value.err));return result.value}
function preciseDelta(result,tx,account){const keys=tx.compileMessage().accountKeys.map(k=>k.toBase58()),i=keys.indexOf(account);const a=result.preTokenBalances?.find(t=>t.accountIndex===i),b=result.postTokenBalances?.find(t=>t.accountIndex===i);if(i<0||!b)throw Error('RPC did not return enough balance evidence to verify the simulation.');return BigInt(b.uiTokenAmount.amount)-BigInt(a?.uiTokenAmount?.amount||'0');}
function verifyMovement(res,b){if(preciseDelta(res,b.tx,b.source)!==-BigInt(b.raw)||preciseDelta(res,b.tx,b.destination)!==BigInt(b.raw))throw Error('Simulated token movement did not match the reviewed amount.');}
async function freshMint(mint){const a=(await rpc('getAccountInfo',[mint,{encoding:'jsonParsed',commitment:'confirmed'}])).value;const p=a?.data?.parsed;if(!p||p.type!=='mint')throw Error('Mint not verified live.');return {mint,program:a.data.program,decimals:p.info.decimals,supply:p.info.supply,freeze:!!p.info.freezeAuthority,extensions:p.info.extensions?.map(x=>x.extension)||[]}}
async function liveBlock(){return (await rpc('getLatestBlockhash',[{commitment:'confirmed'}])).value.blockhash}
window.moonbagWallet={address:()=>wallet,async simulateLock(plan){
 if(!wallet||wallet!==plan.recipient)throw Error('Connect your own wallet and review the lock again.');
 const t=await freshMint(plan.mint),blockhash=await liveBlock(),start=Math.floor(Date.now()/1000);
 const b=buildLock({wallet,mint:t,amount:plan.amount,unlock:Math.floor(plan.deadline/1000),start,blockhash});
 const balance=await rpc('getTokenAccountBalance',[b.source,{commitment:'confirmed'}]);if(BigInt(balance.value.amount)<BigInt(b.raw))throw Error('Not enough tokens in your associated token account.');
 const res=await simulate(b.tx);verifyMovement(res,b);
 return {escrow:b.escrow,units:res.unitsConsumed,amount:plan.amount,solCost:res.preBalances&&res.postBalances?(res.preBalances[0]-res.postBalances[0])/1e9:null};
},async simulateClaim(receipt){
 if(!wallet||wallet!==receipt.recipient)throw Error('Connect the recipient wallet.');
 const r=await fetch('/api/receipt?address='+encodeURIComponent(receipt.address));const data=await r.json();if(!r.ok||data.cached)throw Error('Refresh a live receipt before simulating.');
 const t=await freshMint(data.escrow.mint),blockhash=await liveBlock();const b=buildClaim({wallet,mint:t,receipt:data.escrow,blockhash});
 const res=await simulate(b.tx);verifyMovement(res,b);return {raw:b.raw,units:res.unitsConsumed,solCost:res.preBalances&&res.postBalances?(res.preBalances[0]-res.postBalances[0])/1e9:null};
}};
