import { admin,cors,dbError,json,readBody } from '../_shared/http.ts';
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  const requestId=crypto.randomUUID();
  if(req.method!=='POST')return json({error:{message:'POST required.'}},405,requestId);
  try{
    const targetToken=req.headers.get('Authorization')?.replace(/^Bearer /i,'');
    const payload=JSON.parse(new TextDecoder().decode(await readBody(req,24000)));
    const guestToken=payload.guest_access_token;
    if(!targetToken||typeof guestToken!=='string'||guestToken.length>12000)return json({error:{message:'Sign in to both accounts before combining records.'}},401,requestId);
    const db=admin();
    const [source,target]=await Promise.all([db.auth.getUser(guestToken),db.auth.getUser(targetToken)]);
    if(source.error||target.error||!source.data.user||!target.data.user)return json({error:{message:'An account session expired. Sign in again and retry.'}},401,requestId);
    if(source.data.user.id===target.data.user.id||source.data.user.is_anonymous!==true||target.data.user.is_anonymous!==false)
      return json({error:{message:'Keep the guest profile open and sign in to your existing account.'}},403,requestId);
    for(let attempt=0;attempt<3;attempt++){
      const merged=await db.rpc('merge_guest_account_records',{p_guest:source.data.user.id,p_target:target.data.user.id});
      if(!merged.error)return json(merged.data,200,requestId);
      if(!['40P01','40001'].includes(merged.error.code)||attempt===2)return dbError(merged.error,requestId);
      await new Promise(resolve=>setTimeout(resolve,100*(attempt+1)));
    }
    return json({error:{message:'Your records changed during the merge. Please retry.'}},409,requestId);
  }catch{return json({error:{message:'The accounts could not be combined. Keep your guest session open and retry.'}},400,requestId);}
});
