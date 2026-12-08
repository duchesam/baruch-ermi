import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,mergeRecords} from '../public/lead-assets/logic.mjs';

test('PropWire rows retain source, strategy, contact, and financing data without implying verification or consent',()=>{
 const record=normalize({propertyaddress:'101 Fictional Ave',city:'Tampa',ownername:'Sample Owner',phone:'(813) 555-0100',emailaddress:'OWNER@example.test',loan_type:'FHA',listprice:'$325,000',mortgagebalance:'$180,000',monthlypiti:'$1,450',source:'PropWire export'}, {strategyBucket:'ASSUMABLE_DOM60'});
 assert.equal(record.strategyBucket,'ASSUMABLE_DOM60');
 assert.equal(record.outreach.phone,'(813) 555-0100');
 assert.equal(record.outreach.email,'OWNER@example.test');
 assert.equal(record.outreach.phoneVerified,false);
 assert.equal(record.outreach.emailVerified,false);
 assert.equal(record.outreach.smsConsent,false);
 assert.equal(record.outreach.emailConsent,false);
 assert.equal(record.estMortgageBalance,180000);
 assert.equal(record.askingPrice,325000);
 assert.equal(record.monthlyPiti,1450);
 assert.match(record.sources[0].name,/PropWire/);
 assert.equal(record.sequenceStatus,'NURTURE');
});

test('batch import merges exact property matches while preserving contact conflicts for review',()=>{
 const existing=normalize({parcelid:'ABC-1',address:'101 Main St',city:'Tampa',owner:'Sample Owner',email:'old@example.test'});
 const incoming=normalize({parcelid:'ABC-1',address:'101 Main Street',city:'Tampa',owner:'Sample Owner',email:'new@example.test',phone:'8135550100'}, {strategyBucket:'SF_HIGH_EQUITY'});
 const result=mergeRecords([existing],[incoming]);
 assert.equal(result.records.length,1);
 assert.equal(result.merged,1);
 assert.equal(result.records[0].outreach.email,'old@example.test');
 assert.equal(result.records[0].outreach.phone,'8135550100');
 assert.match(result.records[0].notes,/Contact import conflict/);
 assert.equal(result.records[0].strategyBucket,'SF_HIGH_EQUITY');
});

test('same phone or email on a different address is retained as a separate property for review',()=>{
 const first=normalize({address:'101 Main St',city:'Tampa',phone:'8135550100'});
 const second=normalize({address:'202 Oak St',city:'Tampa',phone:'(813) 555-0100'});
 const result=mergeRecords([first],[second]);
 assert.equal(result.records.length,2);
 assert.equal(result.merged,0);
 assert.equal(result.contactMatches,1);
 assert.match(result.records[0].notes,/Possible shared contact/);
 assert.match(result.records[1].notes,/Possible shared contact/);
});
