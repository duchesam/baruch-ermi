export const STRATEGY_BUCKETS=['SF_HIGH_EQUITY','ASSUMABLE_DOM60','AGENT_PARTNER'];
export const OUTREACH_TOUCHES=[
 {step:1,day:1,channel:'EMAIL'},
 {step:2,day:2,channel:'SMS'},
 {step:3,day:5,channel:'SMS'},
 {step:4,day:9,channel:'EMAIL'},
 {step:5,day:14,channel:'CALL'},
 {step:6,day:21,channel:'SMS'}
];
const clean=v=>typeof v==='string'?v.trim():'';
export function normalizePhone(value){const digits=String(value||'').replace(/\D/g,'');if(digits.length===10)return '+1'+digits;if(digits.length===11&&digits.startsWith('1'))return '+'+digits;return '';}
export function isOptOut(text){return /\b(?:stop|unsubscribe|cancel|end|quit)\b/i.test(String(text||''));}
export function validConsentDate(value,now=new Date()) {if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const parsed=Date.parse(value+'T00:00:00Z');return Number.isFinite(parsed)&&new Date(parsed).toISOString().slice(0,10)===value&&parsed<=now.getTime();}
export function sequenceEligibility(record,now=new Date()){
 const c=record?.outreach||{};const issues=[];
 if(record?.demo)issues.push('Fictional sample records cannot be enrolled.');
 if(record?.stage==='Do not contact'||c.suppressed||record?.sequenceStatus==='OPTED_OUT')issues.push('Do-not-contact suppression is active.');
 if(record?.strategyBucket==='AGENT_PARTNER')issues.push('Agent partner inquiries skip cold outreach.');
 if(!['SF_HIGH_EQUITY','ASSUMABLE_DOM60'].includes(record?.strategyBucket))issues.push('Choose a supported seller strategy bucket.');
 const checked=record?.checks&&['ownership','authority','status','mail'].every(key=>record.checks[key]===true);
 const verifiedAt=Date.parse(record?.verifiedAt||'');
 if(!checked||!Number.isFinite(verifiedAt)||verifiedAt>now.getTime()||now.getTime()-verifiedAt>=30*86400000)issues.push('Complete and refresh the property and seller-authority checks before enrollment.');
 if(!clean(c.email)||c.emailVerified!==true||c.emailConsent!==true||!clean(c.emailConsentSource)||!validConsentDate(c.emailConsentDate,now))issues.push('Verify the email and record the email permission source and date.');
 if(!clean(c.phone)||!normalizePhone(c.phone)||c.phoneVerified!==true||c.smsConsent!==true||!clean(c.consentSource)||!validConsentDate(c.consentDate,now))issues.push('Verify the phone and record SMS permission, source, and date.');
 return {eligible:issues.length===0,issues};
}
const contactName=r=>clean(r?.outreach?.recipient)||'there';
const property=r=>clean(r?.address)||clean(r?.parcel)||'the property';
const url='https://baruch-ermi.org/agent-partners';
export function composeTouch(record,step){
 const name=contactName(record),address=property(record),bucket=record.strategyBucket;
 switch(step){
  case 1:return {channel:'EMAIL',subject:'A thoughtful review of your property options',body:`Hello ${name},\n\nI’m Ermi with Baruch-Ermi LLC in Tampa Bay. If you are considering a sale of ${address}, we can review an as-is purchase and, where the verified loan and lender terms permit, a creative structure. Any numbers and terms would be discussed with you and your representative before a decision.\n\nIf a conversation would be useful, you can reply here or use ${url}. If you did not request this email, you can reply and ask us to stop.`};
  case 2:return {channel:'SMS',body:`Hi ${name}, Ermi at Baruch-Ermi LLC here. I sent a brief email about reviewing property sale options. If relevant: ${url} Reply STOP to opt out.`};
  case 3:return {channel:'SMS',body:bucket==='ASSUMABLE_DOM60'?`If an existing FHA/VA loan is present, we can first verify whether assumption is actually allowed and whether terms fit. No assumptions until the servicer confirms. Call/text (833) 523-3104. Reply STOP to opt out.`:`If seller financing may fit, we can discuss a proposed price and installment terms for review. Please ask your tax advisor about tax treatment. Call/text (833) 523-3104. Reply STOP to opt out.`};
  case 4:return {channel:'EMAIL',subject:'Three possible ways to review a purchase',body:`Hello ${name},\n\nA property conversation can start with three structures, depending on the facts and professional review:\n\n1. As-is cash purchase: agree on price, due diligence, title, and closing terms.\n2. Seller financing: consider written note terms, payment, security, servicing, and tax review.\n3. Loan assumption or debt takeover: only if the existing loan, servicer, lender approval, title, and legal requirements support it.\n\nWe respect your agent’s representation and any applicable commission agreement. We do not assume a structure is available before it is verified. If you want to discuss the property, reply or visit ${url}.\n\nErmi\nBaruch-Ermi LLC`};
  case 5:return {channel:'CALL',subject:'Call task',body:`Call ${normalizePhone(record?.outreach?.phone)||'(phone needs verification)'} about ${address}. Review prior correspondence and consent first. Do not leave a message if contact permission or identity is uncertain.`};
  case 6:return {channel:'SMS',body:`I’ll close my follow-up for now. If a property review is useful later, you can find us at ${url}. Reply STOP to opt out.`};
  default:throw Object.assign(new Error('Unknown outreach sequence step.'),{status:400});
 }
}
export function nextSequenceTouch(record){const nextStep=(Number(record.sequenceStep)||0)+1;if(nextStep>6)return null;return OUTREACH_TOUCHES.find(t=>t.step===nextStep)||null;}
export function dueSequenceRecords(records,now=new Date(),limit=25){return records.filter(r=>r.sequenceStatus==='ACTIVE'&&r.nextTouchAt&&Date.parse(r.nextTouchAt)<=now.getTime()&&r.stage!=='Do not contact'&&!r.demo).sort((a,b)=>Date.parse(a.nextTouchAt)-Date.parse(b.nextTouchAt)).slice(0,Math.max(0,Math.min(25,limit)));}
export function applyTouchResult(record,step,at=new Date()){
 const next=structuredClone(record),touch=OUTREACH_TOUCHES.find(t=>t.step===step);if(!touch)throw Object.assign(new Error('Unknown outreach sequence step.'),{status:400});
 next.sequenceStep=step;next.lastContactedAt=at.toISOString();
 if(step===6){next.sequenceStatus='NURTURE';const due=new Date(at);due.setUTCDate(due.getUTCDate()+30);next.nextTouchAt=due.toISOString();}
 else{next.sequenceStatus='ACTIVE';const due=new Date(at),targetDay=OUTREACH_TOUCHES.find(t=>t.step===step+1)?.day;if(targetDay===undefined)throw Error('Next sequence touch missing.');const start=next.sequenceStartedAt?new Date(next.sequenceStartedAt):new Date(at);start.setUTCDate(start.getUTCDate()+targetDay);next.nextTouchAt=start.toISOString();}
 return next;
}
