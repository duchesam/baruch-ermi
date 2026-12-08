import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchRecentProbateFiles,listRecentProbateFiles} from '../lib/probate-public-feed.mjs';

const now=new Date('2026-12-08T12:00:00.000Z');

test('public feed lists only exact Clerk probate CSVs within requested range',async()=>{
 const html=['20261207','20261206','20261201','20261107'].map(date=>`<a href="ProbateFiling_${date}.csv">file</a>`).join('')+'<a href="../ProbateFiling_20261207.csv">bad path</a><a href="other.csv">unrelated</a>';
 const fetchImpl=async()=>({ok:true,text:async()=>html});
 const files=await listRecentProbateFiles({fetchImpl,now,days:7});
 assert.deepEqual(files.map(file=>file.name),['ProbateFiling_20261207.csv','ProbateFiling_20261206.csv','ProbateFiling_20261201.csv']);
 assert.equal(files[0].url,'https://publicrec.hillsclerk.com/Probate/dailyfilings/ProbateFiling_20261207.csv');
});

test('public feed fetches a bounded recent CSV batch and keeps source URLs',async()=>{
 const html='<a href="ProbateFiling_20261207.csv">file</a><a href="ProbateFiling_20261206.csv">file</a>';
 const requested=[];
 const fetchImpl=async url=>{requested.push(url);return {ok:true,text:async()=>url.endsWith('/')?html:'CaseNumber,PartyType,CaseTypeDescription\n26-CP-000001,Decedent,Formal Administration\n'};};
 const result=await fetchRecentProbateFiles({fetchImpl,now,days:7});
 assert.equal(result.files.length,2);
 assert.equal(result.files[0].name,'ProbateFiling_20261207.csv');
 assert.ok(result.files[0].text.includes('26-CP-000001'));
 assert.equal(requested.length,3);
});

test('public feed refuses redirects and oversized listings or CSV files',async()=>{
 const options=[];
 const listing='<a href="ProbateFiling_20261207.csv">file</a>';
 const redirectFetch=async(_url,init)=>{options.push(init);return {ok:true,text:async()=>listing};};
 await listRecentProbateFiles({fetchImpl:redirectFetch,now,days:7});
 assert.equal(options[0].redirect,'error');

 await assert.rejects(()=>listRecentProbateFiles({fetchImpl:async()=>new Response('x'.repeat(1_000_001)),now,days:7}),/directory exceeds/);
 await assert.rejects(()=>fetchRecentProbateFiles({fetchImpl:async url=>url.endsWith('/')?{ok:true,text:async()=>listing}:new Response('x'.repeat(2_000_001)),now,days:7}),/ProbateFiling_20261207\.csv exceeds/);
});

test('public feed keeps serialized batches below the Vercel response limit',async()=>{
 const listing='<a href="ProbateFiling_20261207.csv">file</a><a href="ProbateFiling_20261206.csv">file</a>';
 const fetchImpl=async url=>url.endsWith('/')?{ok:true,text:async()=>listing}:{ok:true,text:async()=> 'x'.repeat(1_800_000)};
 await assert.rejects(()=>fetchRecentProbateFiles({fetchImpl,now,days:7}),/3\.5 MB safe import limit/);
});

test('public feed rejects invalid date ranges',async()=>{
 await assert.rejects(()=>listRecentProbateFiles({fetchImpl:async()=>{throw Error('should not fetch');},now,days:31}),/1 to 30 days/);
});
