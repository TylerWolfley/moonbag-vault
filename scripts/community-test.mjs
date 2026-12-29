import assert from 'node:assert/strict';
import worker,{campaignRollup} from '../worker/index.js';
const now=Math.floor(Date.now()/1000), mint='DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',until=now+86400;
const e={mint,address:'a',recipient:'x',isHard:true,cancelled:0,cliff:until,end:until+60,future:'1000000'};
const r={token:{mint,decimals:5,price:2},escrows:7,unknown:0,asOf:now*1000,receipts:[e,{...e,address:'b',recipient:'x',future:'2000000'},{...e,address:'c',cliff:until-1},{...e,address:'d',isHard:false},{...e,address:'e',cancelled:1},{...e,address:'f',mint:'wrong'},e]};
const o=campaignRollup(r,until,40);assert.equal(o.raw,'3000000');assert.equal(o.locked,30);assert.equal(o.usd,60);assert.equal(o.progress,75);assert.equal(o.recipients,1);assert.equal(o.escrows,2);assert.equal(o.partial,false);assert.equal(campaignRollup({...r,escrows:9,cached:true},until,40).partial,true);assert.equal(campaignRollup({...r,unknown:1},until,40).partial,true);
for(const query of ['mint=bad&until='+until+'&goal=100','mint='+mint+'&until='+now+'&goal=100','mint='+mint+'&until='+until+'&goal=-1','mint='+mint+'&until='+until+'&goal=NaN']){const response=await worker.fetch(new Request('https://example.test/api/campaign?'+query));assert.equal(response.status,400)}
const html=await(await worker.fetch(new Request('https://example.test/'))).text();assert(html.includes('Moonbag Passport'));assert(html.includes('Community vaults'));assert(html.includes('No token mint or payment required in beta'));assert(html.includes('Copy proof link'));new Function(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
console.log('PASS: exact-mint and eligible-cliff matching, immutable lock filtering, duplicate/recipient accounting, partial coverage, target progress, bad inputs, UI script and proof links.');
