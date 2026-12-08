const clean = value => typeof value === 'string' ? value.trim() : '';
const amount = (value, label, { zero = false } = {}) => {
 if(typeof value==='string'&&!value.trim())throw new Error(label+' is required.');
 const raw = typeof value === 'number' ? value : Number(String(value ?? '').replace(/[,$\s]/g,''));
 if (!Number.isFinite(raw) || raw > 10_000_000_000 || (zero ? raw < 0 : raw <= 0)) throw new Error(label+' must be a valid '+(zero?'non-negative':'positive')+' amount.');
 return raw;
};
const usd = value => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);
export function buildThreeOptionProposal({recipient='',address='',askingPrice,mortgageBalance,monthlyPiti}) {
 const ask=amount(askingPrice,'Asking price'),balance=amount(mortgageBalance,'Estimated mortgage balance',{zero:true}),piti=amount(monthlyPiti,'Monthly PITI',{zero:true});
 const name=clean(recipient)||'there',place=clean(address)||'the property';
 const estimatedDifference=ask-balance;
 const subject='Three purchase structures to review — '+place;
 const body=`Hello ${name},\n\nThank you for sharing ${place}. Based on the preliminary figures provided, here are three structures we can discuss. These are discussion points, not a binding offer or a promise that a financing structure is available.\n\nFigures supplied for review\n• Asking price: ${usd(ask)}\n• Estimated mortgage balance: ${usd(balance)}\n• Monthly PITI: ${usd(piti)}\n• Asking price less estimated balance: ${usd(estimatedDifference)} before liens, arrears, taxes, closing costs, payoff changes, or other adjustments. This is not confirmed equity or net proceeds.\n\nOPTION 1 — AS-IS CASH PURCHASE\nWe can review a cash purchase price and closing timeline after confirming condition, title, payoff, access, and the seller’s priorities. The final price and terms would be documented in a written agreement.\n\nOPTION 2 — SELLER FINANCING\nWe can discuss a proposed purchase price and seller-held note, including any down payment, interest, payment schedule, security, servicing, and maturity date. The existing mortgage and any lender, title, legal, and tax implications must be reviewed before this structure can be considered.\n\nOPTION 3 — LOAN ASSUMPTION OR DEBT TAKEOVER\nWe can investigate whether the existing loan may be assumed or otherwise handled with the lender’s written approval. The estimated balance and PITI above are unverified inputs; the servicer must confirm current payoff, payment status, eligibility, approval requirements, and all terms.\n\nYou may choose which option, if any, is worth exploring. Your agent’s representation and any applicable commission agreement will be respected. Nothing changes unless everyone agrees to final written terms. Please consult qualified legal, lending, title, and tax professionals before entering a transaction.\n\nErmi\nBaruch-Ermi LLC\n(833) 523-3104 · admin@baruch-ermi.org`;
 return {subject,body,askingPrice:ask,mortgageBalance:balance,monthlyPiti:piti,estimatedDifference};
}
