import Layout from '../components/Layout';
import InquiryForm from '../components/InquiryForm';
import {faqSchema,serviceSchema} from '../lib/seo';

const description='Request a no-obligation review for an as-is home, inherited property, or flexible purchase discussion in Tampa Bay and surrounding communities.';
const options=[
  ['A straightforward cash purchase','Discuss selling without taking on a renovation first. Price, condition, title, and closing details are reviewed before any agreement.'],
  ['An inherited property','Tell us about the property and where you are in the process. Any purchase depends on confirming ownership and the authority to sell.'],
  ['A different purchase structure','Where appropriate, seller financing or a Subject-To purchase may be considered. Terms and risks need careful review with qualified professionals.'],
];
const faqs=[
  ['Do I need to make repairs first?','You can ask us to review a property in its current condition. Repair needs are part of the evaluation.'],
  ['Does submitting this form commit me to selling?','No. An inquiry starts a conversation; only a signed agreement establishes agreed purchase terms.'],
  ['How is a purchase price determined?','Condition, comparable sales, repair scope, title issues, and purchase terms all affect the evaluation. Any estimate requires verification.'],
  ['What does Subject-To mean?','It generally means acquiring a property subject to an existing loan. It does not automatically release the seller from liability, and due-on-sale provisions may apply. Get independent legal and lending advice before proceeding.'],
];

export default function Sellers(){return <Layout
  title="Sell Your House As-Is in Tampa Bay"
  description={description}
  path="/sell-your-property"
  schemas={[
    serviceSchema({name:'Tampa Bay property review',description,path:'/sell-your-property',serviceType:'Residential property acquisition review'}),
    faqSchema(faqs),
  ]}
><section className="page-intro"><div className="wrap"><span className="eyebrow">FOR HOMEOWNERS · TAMPA BAY</span><h1>Your next chapter.<br/><em>On clearer terms.</em></h1><p>You don’t need every answer before reaching out. Tell us about your property, your plans, and what a useful next step would look like.</p></div></section><section className="section"><div className="wrap content-grid"><div><span className="eyebrow">START WITH YOUR SITUATION</span><h2>A conversation.<br/>Then a practical plan.</h2><p>We consider properties in Riverview, Wimauma, Brandon, Tampa, Wesley Chapel, and surrounding markets. Each property is reviewed individually.</p><div className="info-list">{options.map(([t,p])=><article className="info-item" key={t}><h3>{t}</h3><p>{p}</p></article>)}</div><p className="small">If you have a pending auction or legal deadline, contact your attorney or lender directly. Submitting an inquiry does not pause a deadline.</p></div><div className="form-panel"><h2>Let’s review your property.</h2><p className="small">Share a few details to begin. No obligation.</p><InquiryForm/></div></div></section><section className="section approach"><div className="wrap faq-list"><span className="eyebrow">QUESTIONS, ANSWERED</span><h2 className="content-section-title">Common property-review questions</h2>{faqs.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section></Layout>;}
