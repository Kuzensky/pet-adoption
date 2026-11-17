import { requireClient } from '../../lib/supabase';
import { demo, clone } from '../pets/demo';
import type { Assignment, RoleRequest } from '../pets/types';
import { persistDemoChanges } from '../pets/demo-dataset';
export type VolunteerScope={userId:string;demo:boolean;admin:boolean};
export type VolunteerWork={requests:RoleRequest[];assignments:(Assignment&{shelter_name:string;organization_id:string})[]};
export type VolunteerRequestJourney={request:RoleRequest;shelter:{id:string;name:string};can_manage:boolean;has_access:boolean};
export const volunteerApi={
  async work(scope:VolunteerScope):Promise<VolunteerWork>{
    if(scope.demo)return clone({requests:demo.requests.filter(r=>r.user_id===scope.userId).map(r=>({...r,shelter_name:demo.shelters.find(s=>s.id===r.organization_id)?.name??demo.shelters[0].name})),
      assignments:demo.assignments.filter(a=>a.volunteer_id===scope.userId).map(a=>{const report=demo.rescues.find(r=>r.id===a.report_id);const shelter=demo.shelters.find(s=>s.id===report?.organization_id)??demo.shelters[0];return {...a,shelter_name:shelter.name,organization_id:shelter.id};})});
    const result=await requireClient().rpc('get_my_volunteer_work');if(result.error)throw result.error;
    return result.data as unknown as VolunteerWork;
  },
  async request(scope:VolunteerScope,id:string):Promise<VolunteerRequestJourney>{
    if(scope.demo){const request=demo.requests.find(r=>r.id===id&&(r.user_id===scope.userId||scope.admin));if(!request)throw new Error('Volunteer request not accessible.');
      return clone({request,shelter:demo.shelters.find(s=>s.id===request.organization_id)??demo.shelters[0],can_manage:scope.admin,has_access:request.status==='approved'});}
    const result=await requireClient().rpc('get_volunteer_request',{p_id:id});if(result.error)throw result.error;
    return result.data as unknown as VolunteerRequestJourney;
  },
};
// Sample-workspace changes made through these calls persist on the device.
persistDemoChanges(volunteerApi);
