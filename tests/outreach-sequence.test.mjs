import test from 'node:test';
import assert from 'node:assert/strict';
import {applyTouchResult,composeTouch,dueSequenceRecords,isOptOut,normalizePhone,sequenceEligibility} from '../lib/outreach-sequence.mjs';

const now=new Date('2026-12-08T12:00:00Z');
const ready={id:'property:1',address:'101 Fictional Ave',strategyBucket:'SF_HIGH_EQUITY',stage:'Research',verifiedAt:'2026-12-01',checks:{ownership:true,authority:true,status:true,mail:true},outreach:{recipient:'Sample Owner',phone:'(813) 555-0100',email:'owner@example.test',phoneVerified:true,emailVerified:true,smsConsent:true,emailConsent:true,consentSource:'Fictional form opt-in',consentDate:'2026-12-01',emailConsentSource:'Fictional email form opt-in',emailConsentDate:'2026-12-01',suppressed:false}};

test('sequence requires verified channel-specific permission and rejects agent partner or sample records',()=>{
 assert.deepEqual(sequenceEligibility(ready,now),{eligible:true,issues:[]});
 assert.equal(sequenceEligibility({...ready,outreach:{...ready.outreach,smsConsent:false}},now).eligible,false);
 assert.equal(sequenceEligibility({...ready,outreach:{...ready.outreach,emailConsentSource:''}},now).eligible,false);
 assert.equal(sequenceEligibility({...ready,strategyBucket:'AGENT_PARTNER'},now).issues.some(x=>x.includes('skip cold outreach')),true);
 assert.equal(sequenceEligibility({...ready,demo:true},now).eligible,false);
});

test('touch content uses cautious financing language and separates the human call task',()=>{
 assert.match(composeTouch(ready,3).body,/proposed price and installment terms/);
 assert.match(composeTouch({...ready,strategyBucket:'ASSUMABLE_DOM60'},3).body,/servicer confirms/);
 assert.match(composeTouch(ready,4).body,/respect your agent/i);
 assert.equal(composeTouch(ready,5).channel,'CALL');
});

test('due queue is capped at 25 and opt-out words are recognized',()=>{
 const list=Array.from({length:30},(_,i)=>({...ready,id:String(i),sequenceStatus:'ACTIVE',nextTouchAt:'2026-12-08T11:00:00.000Z'}));
 list.push({...ready,id:'future',sequenceStatus:'ACTIVE',nextTouchAt:'2026-12-09T11:00:00.000Z'});
 assert.equal(dueSequenceRecords(list,now,99).length,25);
 assert.equal(isOptOut('Please STOP all texts'),true);
 assert.equal(isOptOut('cancel my earlier note'),true);
 assert.equal(isOptOut('I might be interested'),false);
 assert.equal(normalizePhone('813-555-0100'),'+18135550100');
});

test('touch advancement schedules next touch and final nurture in UTC',()=>{
 const enrolled={...ready,sequenceStartedAt:'2026-12-07T12:00:00.000Z',sequenceStep:1};
 assert.equal(applyTouchResult(enrolled,1,now).nextTouchAt,'2026-12-09T12:00:00.000Z');
 const final=applyTouchResult({...enrolled,sequenceStep:5},6,now);
 assert.equal(final.sequenceStatus,'NURTURE');
 assert.equal(final.nextTouchAt,'2027-01-07T12:00:00.000Z');
});
