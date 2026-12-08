import {parseProbateCSV,mergeCases} from '../public/lead-assets/probate-logic.mjs';

const BASE='https://publicrec.hillsclerk.com/Probate/dailyfilings/';
const FILE_RE=/^ProbateFiling_(\d{8})\.csv$/;
const MAX_FILE_BYTES=2_000_000;
const MAX_BATCH_BYTES=8_000_000;

export async function listRecentProbateFiles({fetchImpl=fetch,now=new Date(),days=7}={}){
 if(!Number.isInteger(days)||days<1||days>30)throw Object.assign(new Error('Choose a date range from 1 to 30 days.'),{status:400});
 const response=await fetchImpl(BASE,{headers:{accept:'text/html'},signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Object.assign(new Error('The Clerk public filing directory is temporarily unavailable.'),{status:502});
 const html=await response.text();
 const min=new Date(now);min.setUTCDate(min.getUTCDate()-days);
 const names=[...html.matchAll(/href=["']([^"']+\.csv)["']/gi)].map(match=>decodeURIComponent(match[1].split('/').pop()));
 return [...new Set(names)].flatMap(name=>{
  const match=FILE_RE.exec(name);if(!match)return [];
  const stamp=match[1],date=`${stamp.slice(0,4)}-${stamp.slice(4,6)}-${stamp.slice(6,8)}`;
  if(!Number.isFinite(Date.parse(date+'T00:00:00Z'))||date<min.toISOString().slice(0,10)||date>now.toISOString().slice(0,10))return [];
  return [{name,date,url:BASE+name}];
 }).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,7);
}

export async function fetchRecentProbateFiles({fetchImpl=fetch,now=new Date(),days=7}={}){
 const listing=await listRecentProbateFiles({fetchImpl,now,days});
 const files=[];let total=0;
 for(const item of listing){
  const response=await fetchImpl(item.url,{headers:{accept:'text/csv'},signal:AbortSignal.timeout(10000)});
  if(!response.ok)continue;
  const text=await response.text(),size=Buffer.byteLength(text,'utf8');
  if(size>MAX_FILE_BYTES)throw Object.assign(new Error(`${item.name} exceeds the 2 MB file limit.`),{status:413});
  total+=size;if(total>MAX_BATCH_BYTES)throw Object.assign(new Error('Recent Clerk filings exceed the 8 MB import limit. Narrow the date range.'),{status:413});
  if(text.trim())files.push({name:item.name,date:item.date,text});
 }
 return {source:BASE,retrievedAt:now.toISOString(),files};
}

