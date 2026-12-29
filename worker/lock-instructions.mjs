// Derived from Jupiter's published IDL and starter e3b207471a4846bdca351d6709a135d06a14fde2.
// This module only constructs unsigned transactions. Never broadcast from this application.
import {PublicKey,Keypair,Transaction,TransactionInstruction,SystemProgram} from '@solana/web3.js';
export const PROGRAM=new PublicKey('LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn');
export const TOKEN=new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
export const ATA=new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
const MEMO=new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
const NATIVE='So11111111111111111111111111111111111111112';
const pk=x=>new PublicKey(x), bytes=s=>new TextEncoder().encode(s);
const pda=(seeds,program)=>PublicKey.findProgramAddressSync(seeds,program)[0];
export const ata=(owner,mint)=>pda([pk(owner).toBytes(),TOKEN.toBytes(),pk(mint).toBytes()],ATA);
const event=pda([bytes('__event_authority')],PROGRAM);
const meta=(pubkey,isWritable=false,isSigner=false)=>({pubkey:pk(pubkey),isWritable,isSigner});
const write64=(v,o,n)=>new DataView(v.buffer).setBigUint64(o,BigInt(n),true);
export function rawAmount(amount,decimals){
 if(!Number.isInteger(decimals)||decimals<0||decimals>18||!/^\d+(\.\d+)?$/.test(amount))throw Error('Invalid amount or precision.');
 const [i,f='']=amount.split('.'); if(f.length>decimals)throw Error('Too many decimal places.');
 const n=BigInt(i)*10n**BigInt(decimals)+BigInt(f.padEnd(decimals,'0')||'0');
 if(n<=0n||n>18446744073709551615n)throw Error('Amount out of range.');return n;
}
function createAta(payer,owner,mint,address){return new TransactionInstruction({programId:ATA,keys:[meta(payer,true,true),meta(address,true),meta(owner),meta(mint),meta(SystemProgram.programId),meta(TOKEN)],data:Uint8Array.of(1)})}
function assertMint(m){if(m.program!=='spl-token'||m.extensions?.length||m.freeze||m.mint===NATIVE)throw Error('Direct simulation currently supports unfrozen standard SPL tokens only. Use Jupiter for other eligible tokens.');}
export function buildLock({wallet,mint,amount,unlock,start,blockhash,base=Keypair.generate().publicKey}){
 assertMint(mint);
 const sender=pk(wallet),tokenMint=pk(mint.mint); if(!PublicKey.isOnCurve(sender.toBytes()))throw Error('Connect a normal wallet.');
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(unlock)||unlock<=start||unlock>253402300799)throw Error('Choose a future unlock time.');
 const raw=rawAmount(amount,mint.decimals);if(raw>BigInt(mint.supply))throw Error('Amount exceeds supply.');
 const escrow=pda([bytes('escrow'),pk(base).toBytes()],PROGRAM),source=ata(sender,tokenMint),destination=ata(escrow,tokenMint);
 const data=new Uint8Array(63);data.set([181,155,104,183,182,128,35,47]);write64(data,8,start);write64(data,16,unlock);write64(data,24,86400);write64(data,32,raw);write64(data,40,0);write64(data,48,0);data[56]=0;data[57]=0;data[58]=1; // Some(empty slices)
 const ix=new TransactionInstruction({programId:PROGRAM,keys:[meta(base,true,true),meta(escrow,true),meta(tokenMint),meta(destination,true),meta(sender,true,true),meta(source,true),meta(sender),meta(TOKEN),meta(SystemProgram.programId),meta(event),meta(PROGRAM)],data});
 const tx=new Transaction({feePayer:sender,recentBlockhash:blockhash}).add(createAta(sender,escrow,tokenMint,destination),ix);
 return {tx,escrow:escrow.toBase58(),source:source.toBase58(),destination:destination.toBase58(),raw:raw.toString(),unlock,base:pk(base).toBase58()};
}
export function buildClaim({wallet,mint,receipt,blockhash}){
 assertMint(mint);
 const recipient=pk(wallet),tokenMint=pk(mint.mint),escrow=pk(receipt.address);
 if(receipt.mint!==mint.mint||receipt.recipient!==recipient.toBase58()||receipt.cancelled||receipt.tokenProgramFlag!==0||!receipt.isHard||BigInt(receipt.claimable??'0')<=0n)throw Error('No eligible claimable balance for this wallet.');
 const raw=BigInt(receipt.claimable),source=ata(escrow,tokenMint),destination=ata(recipient,tokenMint);
 const data=new Uint8Array(21);data.set([229,87,46,162,21,157,231,114]);write64(data,8,raw);data[16]=1;
 const ix=new TransactionInstruction({programId:PROGRAM,keys:[meta(escrow,true),meta(tokenMint),meta(source,true),meta(recipient,true,true),meta(destination,true),meta(MEMO),meta(TOKEN),meta(event),meta(PROGRAM)],data});
 const tx=new Transaction({feePayer:recipient,recentBlockhash:blockhash}).add(createAta(recipient,recipient,tokenMint,destination),ix);
 return {tx,escrow:escrow.toBase58(),source:source.toBase58(),destination:destination.toBase58(),raw:raw.toString()};
}
export function unsignedBase64(tx){const raw=tx.serialize({requireAllSignatures:false,verifySignatures:false});return typeof Buffer!=='undefined'?Buffer.from(raw).toString('base64'):btoa(String.fromCharCode(...raw))}
