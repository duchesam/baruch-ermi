import test from 'node:test';
import assert from 'node:assert/strict';
import { buildThreeOptionProposal } from '../public/lead-assets/creative-offer.mjs';

test('three-option proposal uses supplied figures and labels assumptions',()=>{
 const proposal=buildThreeOptionProposal({recipient:'Fictional Owner',address:'Fictional Ave',askingPrice:'350000',mortgageBalance:'280000',monthlyPiti:'1350'});
 assert.equal(proposal.estimatedDifference,70000);
 assert.match(proposal.body,/Asking price: \$350,000/);
 assert.match(proposal.body,/Estimated mortgage balance: \$280,000/);
 assert.match(proposal.body,/not confirmed equity or net proceeds/);
 assert.match(proposal.body,/lender’s written approval/);
 assert.match(proposal.body,/agent’s representation/);
});

test('proposal rejects missing, malformed, negative, and implausibly large inputs',()=>{
 for(const inputs of [
  {askingPrice:'',mortgageBalance:'0',monthlyPiti:'0'},
  {askingPrice:'not money',mortgageBalance:'0',monthlyPiti:'0'},
  {askingPrice:'100',mortgageBalance:'-1',monthlyPiti:'0'},
  {askingPrice:'100',mortgageBalance:'0',monthlyPiti:'-1'},
  {askingPrice:'100000000000',mortgageBalance:'0',monthlyPiti:'0'}
 ])assert.throws(()=>buildThreeOptionProposal(inputs));
});
