import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { database } from '../../../lib/db.mjs';
import { readWorkspace, writeWorkspace } from '../../../lib/workspace.mjs';
import { isOptOut, normalizePhone } from '../../../lib/outreach-sequence.mjs';
import { sendPrivateEmail } from '../../../lib/outreach-providers.mjs';

export const config = { api: { bodyParser: { sizeLimit: '24kb' } } };
const sameSecret = (a,b) => { if (!a || !b) return false; const x=Buffer.from(a), y=Buffer.from(b); return x.length===y.length && timingSafeEqual(x,y); };
const form = body => {
 if (body && typeof body === 'object') return body;
 const parsed = new URLSearchParams(typeof body === 'string' ? body : '');
 return Object.fromEntries(parsed.entries());
};
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).end();}
 try{
  const expected=process.env.CLICKSEND_WEBHOOK_SECRET;
  if(!expected) return res.status(503).json({error:'Inbound webhook is not configured.'});
  const supplied=String(req.query?.token||req.headers['x-clicksend-token']||'');
  if(!sameSecret(supplied,expected))return res.status(401).json({error:'Unauthorized'});
  const payload=form(req.body), phone=normalizePhone(payload.from||payload.phone||payload.sender), body=String(payload.message||payload.body||'').trim().slice(0,4000);
  const providerId=String(payload.original_message_id||payload.message_id||payload.id||'').slice(0,200);
  if(!phone||!body) return res.status(400).json({error:'A valid sender number and message are required.'});
  const db=database(), idempotencyKey='inbound:clicksend:'+(providerId||createHash('sha256').update(phone+'|'+body+'|'+Math.floor(Date.now()/60000)).digest('hex'));
  const prior=await db.query('SELECT id FROM outreach_logs WHERE idempotency_key=?',[idempotencyKey]);
  if(prior.rows.length)return res.status(200).json({received:true,duplicate:true});
  const workspace=await readWorkspace();
  const matches=workspace.records.filter(record=>normalizePhone(record.outreach?.phone||record.contact?.phone)===phone);
  if(!matches.length)return res.status(404).json({error:'No matching CRM contact was found.'});
  const stopped=isOptOut(body), at=new Date().toISOString();
  for(const record of matches){
   record.outreach??={events:[]}; record.outreach.events??=[];
   record.outreach.events.unshift({at,channel:'SMS',outcome:stopped?'Inbound opt-out received':'Inbound reply received',note:body});
   if(stopped){record.outreach.suppressed=true;record.sequenceStatus='OPTED_OUT';record.stage='Do not contact';record.nextTouchAt='';}
   else {record.sequenceStatus='PAUSED_REPLY';record.leadStatus='Engaged / Needs Numbers';record.stage='Conversation';record.followup=at.slice(0,10);}
  }
  await writeWorkspace(workspace,workspace.revision);
  await db.query('INSERT INTO outreach_logs (id,entity_type,entity_id,channel,direction,step_number,subject,body,provider_message_id,idempotency_key,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(idempotency_key) DO NOTHING',[randomUUID(),'property',matches[0].id,'SMS','INBOUND',0,stopped?'Opt-out':'Reply',body,providerId,idempotencyKey,stopped?'opted_out':'received',at]);
  if(!stopped&&process.env.PRIVATE_EMAIL_USER&&process.env.PRIVATE_EMAIL_PASSWORD){
   const notify=process.env.PRIVATE_EMAIL_ALERT_TO||process.env.PRIVATE_EMAIL_USER;
   try{await sendPrivateEmail({to:notify,subject:'Baruch-Ermi CRM: inbound lead reply',body:`A text reply was received from ${phone} for ${matches.length} matching CRM record(s). Sequence follow-up is paused.\n\nMessage:\n${body}\n\nReview the company workspace before responding.`});}
   catch(error){console.error('Inbound reply alert email failed',{error:error?.message||'unknown'});}
  }
  return res.status(200).json({received:true,optedOut:stopped,matched:matches.length,sequenceStatus:stopped?'OPTED_OUT':'PAUSED_REPLY',alertSent:!stopped&&Boolean(process.env.PRIVATE_EMAIL_USER&&process.env.PRIVATE_EMAIL_PASSWORD)});
 }catch(error){const status=Number(error?.status)||500;return res.status(status).json({error:status>=500?'Inbound reply could not be saved.':error.message});}
}
