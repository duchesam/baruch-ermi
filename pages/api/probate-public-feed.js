import {requireOwner,apiError} from '../../lib/auth.mjs';
import {fetchRecentProbateFiles} from '../../lib/probate-public-feed.mjs';

export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 try{
  await requireOwner(req);
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).end();}
  const days=Number(req.query.days||7);
  return res.json(await fetchRecentProbateFiles({days}));
 }catch(error){apiError(res,error);}
}
