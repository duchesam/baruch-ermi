import { randomUUID } from 'node:crypto';
import { requireOwner, requireOrigin, apiError } from '../../../lib/auth.mjs';
import { database } from '../../../lib/db.mjs';
import { readWorkspace } from '../../../lib/workspace.mjs';
import { validConsentDate } from '../../../lib/outreach-sequence.mjs';
import { buildThreeOptionProposal } from '../../../public/lead-assets/creative-offer.mjs';
import { sendPrivateEmail } from '../../../lib/outreach-providers.mjs';

export const config={api:{bodyParser:{sizeLimit:'16kb'}}};
export default async function handler(req,res){res.setHeader('Cache-Control','private, no-store');try{
 await requireOwner(req);
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).end();}
 requireOrigin(req);
 if(process.env.OFFER_EMAIL_ENABLED!=='true')throw Object.assign(new Error('Proposal email delivery is disabled.'),{status:503});
 const propertyId=typeof req.body?.propertyId==='string'?req.body.propertyId:'';
 const requestId=typeof req.body?.requestId==='string'?req.body.requestId:'';
 if(!propertyId||! /^[\w:-]{1,200}$/.test(propertyId)||! /^[\w-]{12,100}$/.test(requestId))throw Object.assign(new Error('Invalid property or request identifier.'),{status:400});
 const workspace=await readWorkspace(),record=workspace.records.find(item=>item.id===propertyId);
 if(!record)throw Object.assign(new Error('Property record not found.'),{status:404});
 const c=record.outreach||{},checks=record.checks||{},verified=Date.parse(record.verifiedAt||''),now=new Date();
 if(record.demo||record.stage==='Do not contact'||c.suppressed||!['ownership','authority','status','mail'].every(k=>checks[k]===true)||!Number.isFinite(verified)||verified>now.getTime()||now.getTime()-verified>=30*86400000)throw Object.assign(new Error('Current property, authority, and suppression checks must pass before sending.'),{status:409});
 if(!c.emailVerified||!c.emailConsent||!c.emailConsentSource?.trim()||!validConsentDate(c.emailConsentDate,now)||!/^\S+@\S+\.\S+$/.test(c.email||''))throw Object.assign(new Error('A verified email address and separate, dated email permission are required.'),{status:409});
 let proposal;try{proposal=buildThreeOptionProposal({recipient:c.recipient,address:record.address,askingPrice:req.body.askingPrice,mortgageBalance:req.body.mortgageBalance,monthlyPiti:req.body.monthlyPiti});}catch(error){throw Object.assign(error,{status:400});}
 const db=database(),key='offer:'+propertyId+':'+requestId,id=randomUUID(),at=now.toISOString();
 const inserted=await db.query('INSERT INTO outreach_logs (id,entity_type,entity_id,channel,direction,step_number,subject,body,provider_message_id,idempotency_key,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(idempotency_key) DO NOTHING',[id,'property',propertyId,'EMAIL','OUTBOUND',0,proposal.subject,proposal.body,'',key,'queued',at]);
 if(inserted.changes!==1)throw Object.assign(new Error('This proposal request was already processed.'),{status:409});
 try{await sendPrivateEmail({to:c.email,subject:proposal.subject,body:proposal.body});await db.query('UPDATE outreach_logs SET status=? WHERE id=?',['sent',id]);}
 catch(error){await db.query('UPDATE outreach_logs SET status=? WHERE id=?',['failed',id]);throw Object.assign(new Error('Proposal delivery failed. The CRM recorded the attempt for review.'),{status:error?.status||502});}
 return res.status(200).json({sent:true,logId:id,subject:proposal.subject});
 }catch(error){apiError(res,error);}}
