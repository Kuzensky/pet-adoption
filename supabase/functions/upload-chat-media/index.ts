import { Image } from 'https://deno.land/x/imagescript@1.3.0/mod.ts';
import { admin,authenticatedUser,cors,dbError,json,readBody } from '../_shared/http.ts';
import { imageDimensions } from '../_shared/image-dimensions.ts';

Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  const requestId=crypto.randomUUID();
  if(req.method!=='POST')return json({error:{message:'POST required.'}},405,requestId);
  const user=await authenticatedUser(req);
  if(!user)return json({error:{message:'Start a guest session or sign in.'}},401,requestId);
  const url=new URL(req.url),shelter=url.searchParams.get('shelter')??'',customer=url.searchParams.get('customer')??user.id;
  const alt=url.searchParams.get('alt')?.trim()??'Photo shared in shelter conversation';
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if(!uuid.test(shelter)||!uuid.test(customer)||!alt||alt.length>160)return json({error:{message:'Choose a shelter and add a short photo description.'}},400,requestId);
  const db=admin();
  let uploadedPath:string|null=null;
  try {
    const permission=await db.rpc('authorize_chat_upload',{p_actor:user.id,p_shelter:shelter,p_customer:customer});
    if(permission.error)return dbError(permission.error,requestId);
    const bytes=await readBody(req,5*1024*1024),size=imageDimensions(bytes);
    if(!size||!size.width||!size.height||size.width*size.height>12_000_000)throw new Error('Use a JPEG or PNG smaller than 12 megapixels and 5 MB.');
    const image=await Image.decode(bytes);
    const scale=Math.min(1,1600/image.width,1600/image.height);
    if(scale<1)image.resize(Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)));
    const clean=await image.encodeJPEG(85);
    const path=`${shelter}/${customer}/${crypto.randomUUID()}.jpg`;
    const uploaded=await db.storage.from('chat-attachments').upload(path,clean,{contentType:'image/jpeg',upsert:false});
    if(uploaded.error)throw uploaded.error;
    uploadedPath=path;
    const registered=await db.rpc('register_chat_attachment',{p_actor:user.id,p_shelter:shelter,p_customer:customer,p_path:path,p_alt:alt});
    if(registered.error){await db.storage.from('chat-attachments').remove([path]);return dbError(registered.error,requestId);}
    return json(registered.data,201,requestId);
  } catch {
    if(uploadedPath)await db.storage.from('chat-attachments').remove([uploadedPath]);
    return json({error:{message:'Photo could not be processed. Use a JPEG or PNG smaller than 12 megapixels and 5 MB.'}},400,requestId);
  }
});
