import { timingSafeEqual, randomUUID } from 'node:crypto';
import { database } from '../../../lib/db.mjs';
import { readWorkspace, writeWorkspace } from '../../../lib/workspace.mjs';
import { applyTouchResult, composeTouch, dueSequenceRecords, normalizePhone, sequenceEligibility } from '../../../lib/outreach-sequence.mjs';
import { sendClickSendSms, sendPrivateEmail } from '../../../lib/outreach-providers.mjs';

export const config = { maxDuration: 60 };
const authorized = (header, secret) => {
 if (!header?.startsWith('Bearer ') || !secret) return false;
 const a = Buffer.from(header.slice(7)), b = Buffer.from(secret);
 return a.length === b.length && timingSafeEqual(a, b);
};
const providerReady = channel => channel === 'SMS'
 ? Boolean(process.env.CLICKSEND_API_USERNAME && process.env.CLICKSEND_API_KEY && (process.env.CLICKSEND_FROM_NUMBER || '+18335233104') === '+18335233104')
 : channel === 'EMAIL' ? Boolean(process.env.PRIVATE_EMAIL_USER && process.env.PRIVATE_EMAIL_PASSWORD) : true;
const reportError = error => error?.status === 503 ? error.message : 'Delivery failed; inspect provider configuration and retry status.';

export default async function handler(req, res) {
 res.setHeader('Cache-Control', 'private, no-store');
 if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).end(); }
 if (!authorized(req.headers.authorization, process.env.CRON_SECRET)) return res.status(401).json({ error: 'Unauthorized' });
 try {
  const workspace = await readWorkspace();
  const due = dueSequenceRecords(workspace.records, new Date(), 25);
  const items = due.map(record => ({ record, step: (Number(record.sequenceStep) || 0) + 1 }));
  const eligible = items.filter(({ record }) => sequenceEligibility(record).eligible);
  if (process.env.OUTREACH_DELIVERY_ENABLED !== 'true') return res.status(200).json({ mode: 'dry-run', deliveryEnabled: false, due: due.length, eligible: eligible.length, blocked: items.length - eligible.length, message: 'No messages sent and no lead sequence state changed.' });
  const db = database(), results = [];
  for (const { record, step } of eligible) {
   const draft = composeTouch(record, step), type = 'property', key = `outbound:${record.id}:${step}`;
   if (!providerReady(draft.channel)) { results.push({ id: record.id, step, status: 'blocked', reason: `${draft.channel} provider is not configured.` }); continue; }
   const id = randomUUID(), now = new Date().toISOString();
   const inserted = await db.query('INSERT INTO outreach_logs (id,entity_type,entity_id,channel,direction,step_number,subject,body,provider_message_id,idempotency_key,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(idempotency_key) DO NOTHING', [id,type,record.id,draft.channel,'OUTBOUND',step,draft.subject||'',draft.body,'',key,'queued',now]);
   let log;
   if (inserted.changes === 1) log = { id, status: 'queued' };
   else {
    const found = await db.query('SELECT id,status,provider_message_id FROM outreach_logs WHERE idempotency_key=?',[key]);
    log = found.rows[0];
    if (!log || !['sent','task_created'].includes(log.status)) { results.push({ id: record.id, step, status: 'held', reason: 'An earlier attempt needs owner review before retry.' }); continue; }
   }
   if (log.status === 'queued') {
    try {
     const providerMessageId = step === 5 ? '' : draft.channel === 'SMS'
      ? await sendClickSendSms({ to: normalizePhone(record.outreach.phone), body: draft.body, idempotencyKey: key })
      : await sendPrivateEmail({ to: record.outreach.email, subject: draft.subject, body: draft.body });
     const sentStatus = step === 5 ? 'task_created' : 'sent';
     await db.query('UPDATE outreach_logs SET provider_message_id=?,status=? WHERE id=?',[providerMessageId,sentStatus,id]);
     log = { id, status: sentStatus, provider_message_id: providerMessageId };
    } catch (error) {
     await db.query('UPDATE outreach_logs SET status=? WHERE id=?',['failed',id]);
     results.push({ id: record.id, step, status: 'failed', reason: reportError(error) }); continue;
    }
   }
   // Re-read and compare the sequence step to avoid overwriting a concurrent owner edit.
   const current = await readWorkspace(), target = current.records.find(item => item.id === record.id);
   if (!target || (Number(target.sequenceStep) || 0) !== step - 1 || target.sequenceStatus !== 'ACTIVE') {
    results.push({ id: record.id, step, status: 'sent_needs_review', reason: 'Message result was logged, but the lead changed concurrently; reload before continuing.' }); continue;
   }
   const at = new Date().toISOString(), advanced = applyTouchResult(target,step,new Date(at));
   advanced.outreach ??= {}; advanced.outreach.events ??=[];
   advanced.outreach.events.unshift({ at, channel: draft.channel, outcome: step === 5 ? 'Automated call task created; no call placed' : 'Automated message accepted by provider', note: `Sequence touch ${step}` });
   if (step === 5) { advanced.followup = at.slice(0,10); advanced.outreach.callTask = { title: 'Review property options with verified contact', phone: normalizePhone(target.outreach?.phone), due: at.slice(0,10), status: 'Open', createdAt: at }; }
   current.records[current.records.findIndex(item => item.id === record.id)] = advanced;
   try { await writeWorkspace(current,current.revision); results.push({ id: record.id, step, status: log.status }); }
   catch { results.push({ id: record.id, step, status: 'sent_needs_review', reason: 'Delivery was logged, but the workspace changed. Reload and reconcile this lead before the next touch.' }); }
  }
  return res.status(200).json({ mode: 'delivery', deliveryEnabled: true, due: due.length, eligible: eligible.length, results });
 } catch (error) {
  const status = Number(error?.status) || 500;
  return res.status(status).json({ error: status >= 500 ? 'The outreach run could not be completed.' : error.message });
 }
}
