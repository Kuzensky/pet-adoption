// Opt-in hosted integration check. Uses isolated temporary shelters and real
// anonymous Auth sessions; grants test-only staff memberships, then removes all
// fixtures. No email addresses, provider messages, or public pets are created.
import assert from 'node:assert/strict';
import { loadEnvFile } from 'node:process';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

loadEnvFile('.env.local');
const url=process.env.EXPO_PUBLIC_SUPABASE_URL;
const key=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const project=(await readFile('supabase/.temp/project-ref','utf8')).trim();
assert.equal(url,`https://${project}.supabase.co`,'CLI and app must target the same project.');
assert(key,'Configure the publishable key.');
const exec=promisify(execFile),directory=await mkdtemp(join(tmpdir(),'pawlink-chat-check-'));
const actors=[],clients=[];
const shelterA=randomUUID(),shelterB=randomUUID();
let sequence=0;
async function sql(source){
  // The Management API avoids the CLI's temporary direct-connection role when
  // that connection is unavailable. The token is never logged or written out.
  if(process.env.SUPABASE_ACCESS_TOKEN){
    const response=await fetch(`https://api.supabase.com/v1/projects/${project}/database/query`,{
      method:'POST',headers:{Authorization:`Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,'Content-Type':'application/json'},
      body:JSON.stringify({query:source}),signal:AbortSignal.timeout(30000),
    });
    if(!response.ok)throw new Error(`Fixture query failed: ${response.status} ${await response.text()}`);
    return response.json();
  }
  const file=join(directory,`${sequence++}.sql`);
  await writeFile(file,source,{mode:0o600});
  const {stdout}=await exec('supabase',['db','query','--linked','--file',file,'--output-format','json'],{maxBuffer:1024*1024,timeout:120000});
  return JSON.parse(stdout).rows;
}
function client(){const c=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});clients.push(c);return c;}
async function rpc(c,name,args){const result=await c.rpc(name,args);if(result.error)throw new Error(`${name}: ${result.error.message}`);return result.data;}
async function actor(name){
  const c=client();const result=await c.auth.signInAnonymously();
  if(result.error)throw new Error(`Guest session: ${result.error.message}`);
  actors.push(result.data.user.id);
  return {c,id:result.data.user.id,session:result.data.session,name};
}
function profile(name,step=4){return {full_name:name,age:25,city:'Verification city',contact:'',species:['cat'],pet_ages:['adult'],pet_sizes:['small'],home:{},onboarding_step:step,consent_version:'2026-11-v1'};}
try{
  const customer=await actor('Verification customer');
  await rpc(customer.c,'save_my_adopter_profile',{p_data:profile(customer.name,2),p_complete:false});
  const restarted=client();
  const restored=await restarted.auth.setSession(customer.session);
  assert.ifError(restored.error);
  const draft=await rpc(restarted,'get_my_adopter_profile');
  assert.equal(draft.onboarding_step,2);assert.equal(draft.completed_at,null);
  await rpc(restarted,'save_my_adopter_profile',{p_data:profile(customer.name),p_complete:true});
  assert((await rpc(customer.c,'get_my_adopter_profile')).completed_at);
  console.log('PASS: real guest identity saves and resumes onboarding in a separate client.');

  const other=await actor('Verification second customer');
  const staff=await actor('Verification shelter staff');
  const foreign=await actor('Verification other shelter staff');
  for(const person of [other,staff,foreign])await rpc(person.c,'save_my_adopter_profile',{p_data:profile(person.name),p_complete:true});
  await sql(`begin;
    insert into public.organizations(id,name) values('${shelterA}','Messaging verification A'),('${shelterB}','Messaging verification B');
    insert into public.memberships(user_id,organization_id,role) values('${staff.id}','${shelterA}','staff'),('${foreign.id}','${shelterB}','staff');
    commit;`);
  const payload={shelter_id:shelterA,body:'Is there a suitable adult cat?'};
  const retryKey=randomUUID();
  const sent=await rpc(customer.c,'send_shelter_message',{p_payload:payload,p_key:retryKey});
  const retry=await rpc(restarted,'send_shelter_message',{p_payload:payload,p_key:retryKey});
  assert.equal(retry.id,sent.id);
  const second=await rpc(other.c,'send_shelter_message',{p_payload:{shelter_id:shelterA,body:'A separate inquiry'},p_key:randomUUID()});
  assert.notEqual(second.conversation_id,sent.conversation_id);
  const inbox=await rpc(staff.c,'get_conversations',{p_shelter:shelterA});
  assert.equal(inbox.length,2);assert(inbox.every(t=>t.shelter_name==='Messaging verification A'));
  assert((await other.c.rpc('get_conversation',{p_id:sent.conversation_id})).error);
  assert((await foreign.c.rpc('get_conversation',{p_id:sent.conversation_id})).error);
  assert((await foreign.c.rpc('send_shelter_message',{p_payload:{shelter_id:shelterA,customer_id:customer.id,body:'Unauthorized reply'},p_key:randomUUID()})).error);
  console.log('PASS: shelter routing, separate customers, private access, and idempotent retry.');

  let received;
  const event=new Promise(resolve=>{received=resolve;});
  await customer.c.realtime.setAuth(customer.session.access_token);
  const direct=await customer.c.from('messages').select('id').eq('conversation_id',sent.conversation_id);
  assert.ifError(direct.error);assert.equal(direct.data.length,1);
  const channel=customer.c.channel(`verification-${randomUUID()}`).on('postgres_changes',{
    event:'INSERT',schema:'public',table:'messages',filter:`conversation_id=eq.${sent.conversation_id}`,
  },payload=>received(payload.new)).on('system',{},payload=>console.log('Realtime status:',payload.status,payload.message));
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Realtime subscription timed out')),15000);
    channel.subscribe(status=>{if(status==='SUBSCRIBED'){clearTimeout(timer);resolve();}
      else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){clearTimeout(timer);reject(new Error(`Realtime: ${status}`));}});
  });
  const reply=await rpc(staff.c,'send_shelter_message',{p_payload:{shelter_id:shelterA,customer_id:customer.id,body:'Our shelter team can help.'},p_key:randomUUID()});
  assert.equal(reply.sender_name,staff.name);assert.equal(reply.sender_side,'shelter');
  let timer;
  try{const update=await Promise.race([event,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Realtime delivery timed out')),15000);})]);assert.equal(update.id,reply.id);}
  finally{clearTimeout(timer);await customer.c.removeChannel(channel);}
  const thread=await rpc(restarted,'get_conversation',{p_id:sent.conversation_id});
  assert.equal(thread.unread_count,1);
  await rpc(restarted,'mark_conversation_read',{p_id:sent.conversation_id,p_seq:reply.seq});
  assert.equal((await rpc(customer.c,'get_conversation',{p_id:sent.conversation_id})).unread_count,0);
  assert.equal((await rpc(staff.c,'get_conversation',{p_id:sent.conversation_id})).other_read_seq,reply.seq);
  console.log('PASS: actual staff reply reaches a separate session through Realtime and read receipts persist.');
  await sql(`delete from public.memberships where user_id='${staff.id}' and organization_id='${shelterA}' and role='staff';`);
  assert((await staff.c.rpc('get_conversation',{p_id:sent.conversation_id})).error);
  assert((await staff.c.rpc('get_conversation_messages',{p_id:sent.conversation_id})).error);
  console.log('PASS: revoking membership immediately removes access with the existing session.');
}finally{
  await Promise.all(clients.map(c=>c.removeAllChannels()));
  if(actors.length){
    const ids=actors.map(id=>`'${id}'`).join(',');
    await sql(`begin;
      delete from private.notification_outbox where notification_id in(select id from public.notifications where user_id in(${ids}));
      delete from public.notifications where user_id in(${ids});
      delete from public.conversation_reports where reporter_id in(${ids});
      delete from public.conversation_reads where user_id in(${ids});
      delete from public.messages where conversation_id in(select id from public.conversations where customer_id in(${ids}));
      delete from public.conversations where customer_id in(${ids});
      delete from public.chat_attachments where owner_id in(${ids});
      delete from public.audit_events where actor_id in(${ids});
      delete from public.status_history where actor_id in(${ids});
      delete from public.memberships where user_id in(${ids});
      delete from auth.users where id in(${ids});
      delete from public.organizations where id in('${shelterA}','${shelterB}');
      commit;`);
    console.log('Temporary test identities, shelters, and messages removed.');
  }
  await rm(directory,{recursive:true,force:true});
}
