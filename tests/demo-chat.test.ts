import { describe,expect,it } from 'vitest';
import { demoThread,emptyDemoChat,sendDemoMessage } from '../src/modules/chat/demo';
import type { ChatScope } from '../src/modules/chat/types';
const customer:ChatScope={userId:'alex',name:'Alex',demo:true,staff:false};
const shelter={id:'shelter-one',name:'Happy Tails Rescue',photo_url:null};
let counter=0; const id=()=>`id-${++counter}`;
describe('project demo conversation semantics',()=>{
  it('retains one thread and one message across retries',()=>{
    const data=emptyDemoChat(), input={shelter_id:shelter.id,body:'Can I meet Olive?'};
    const first=sendDemoMessage(data,customer,input,'retry-key',shelter,id);
    expect(sendDemoMessage(data,customer,input,'retry-key',shelter,id)).toEqual(first);
    expect(data.threads).toHaveLength(1);expect(data.messages).toHaveLength(1);
    expect(()=>sendDemoMessage(data,customer,{...input,body:'Changed'},'retry-key',shelter,id)).toThrow(/changed/);
  });
  it('allows demonstrating both sides without changing real identity and read positions',()=>{
    const data=emptyDemoChat();
    sendDemoMessage(data,customer,{shelter_id:shelter.id,body:'Hello'},'one',shelter,id);
    const staff={...customer,name:'Sam',staff:true};
    const reply=sendDemoMessage(data,staff,{shelter_id:shelter.id,customer_id:customer.userId,body:'We can arrange a visit.'},'two',shelter,id);
    expect(reply.sender_side).toBe('shelter');expect(reply.sender_id).not.toBe(customer.userId);
    expect(demoThread(data,data.threads[0],customer).unread_count).toBe(1);
    expect(customer.staff).toBe(false);
  });
});
