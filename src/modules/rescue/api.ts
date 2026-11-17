import { requireClient } from '../../lib/supabase';
import { api } from '../pets/api';
import { demo } from '../pets/demo';
import type { Assignment, Rescue } from '../pets/types';
import { Directory, File, Paths } from 'expo-file-system';
import { readDeviceJson, writeDeviceJson } from '../../lib/device-json';
import { persistDemoChanges } from '../pets/demo-dataset';
export type RescuePhoto = { id: string; path: string; alt_text: string; created_at: string; url?: string };
export type RescueHistory = { id: number; new_state: string; reason: string; created_at: string };
export type RescueJourney = { report: Rescue; shelter: { id: string; name: string }; can_manage: boolean;
  intake_listing_id: string | null; photos: RescuePhoto[]; history: RescueHistory[] };
export type AssignmentJourney = { assignment: Assignment; shelter: { id: string; name: string }; can_manage: boolean;
  report_status: string; description: string | null; location_details: string | null;
  photos: RescuePhoto[]; history: RescueHistory[] };
export type RescueScope = { userId: string; demo: boolean; staff: boolean };
const samplePhotoKey = (scope: RescueScope, id: string) => `pawlink.demo-rescue-photos.${scope.userId.replace(/[^a-zA-Z0-9_-]/g,'_')}.${id}`;
async function photos<T extends {photos: RescuePhoto[]}>(value: T): Promise<T> {
  return {...value, photos: await Promise.all(value.photos.map(async p => {
    const result = await requireClient().storage.from('rescue-evidence').createSignedUrl(p.path, 120);
    return {...p, url: result.error ? undefined : result.data.signedUrl};
  }))};
}
export const rescueApi = {
  async report(scope: RescueScope, id: string): Promise<RescueJourney> {
    if (scope.demo) {
      const report = demo.rescues.find(r => r.id === id && (scope.staff || r.reporter_id === scope.userId));
      if (!report) throw new Error('Report not accessible.');
      const shelter = demo.shelters.find(s => s.id === report.organization_id) ?? demo.shelters[0];
      return { report, shelter, can_manage: scope.staff, intake_listing_id: report.intake_listing_id ?? null,
        photos: await readDeviceJson<RescuePhoto[]>(samplePhotoKey(scope,id)) ?? [], history: await api.history('rescue', id) };
    }
    const result = await requireClient().rpc('get_rescue_journey', { p_id: id });
    if (result.error) throw result.error;
    return photos(result.data as unknown as RescueJourney);
  },
  async assignment(scope: RescueScope, id: string): Promise<AssignmentJourney> {
    if (scope.demo) {
      const assignment = demo.assignments.find(a => a.id === id && (scope.staff || a.volunteer_id === scope.userId));
      if (!assignment) throw new Error('Assignment not accessible.');
      const report = demo.rescues.find(r => r.id === assignment.report_id);
      if (!report) throw new Error('Report not found.');
      const accepted = scope.staff || assignment.status === 'accepted';
      return { assignment, shelter: demo.shelters.find(s => s.id === report.organization_id) ?? demo.shelters[0], can_manage: scope.staff,
        report_status: report.status, description: accepted ? report.description : null, location_details: accepted ? report.location_details : null,
        photos: accepted ? await readDeviceJson<RescuePhoto[]>(samplePhotoKey(scope,report.id)) ?? [] : [], history: await api.history('assignment', id) };
    }
    const result = await requireClient().rpc('get_assignment_journey', { p_id: id });
    if (result.error) throw result.error;
    return photos(result.data as unknown as AssignmentJourney);
  },
  async upload(scope: RescueScope, id: string, uri: string, alt: string, key: string): Promise<void> {
    if (scope.demo) {
      const report = await rescueApi.report(scope,id);
      if (['resolved','closed'].includes(report.report.status)) throw new Error('Add photos while this report is open.');
      const saved = await readDeviceJson<RescuePhoto[]>(samplePhotoKey(scope,id)) ?? [];
      if (saved.some(photo => photo.id === key)) return;
      if (saved.length >= 6) throw new Error('A report can have up to six photos.');
      const source = new File(uri);
      if (source.size > 5*1024*1024) throw new Error('Use a photo smaller than 5 MB.');
      const directory = new Directory(Paths.document,'pawlink-demo-rescue',scope.userId.replace(/[^a-zA-Z0-9_-]/g,'_'),id);
      directory.create({idempotent:true,intermediates:true});
      const target = new File(directory,`${key}${source.extension.toLowerCase()==='.png'?'.png':'.jpg'}`);
      await source.copy(target);
      await writeDeviceJson(samplePhotoKey(scope,id),[...saved,{id:key,path:target.uri,url:target.uri,alt_text:alt,created_at:new Date().toISOString()}]);
      return;
    }
    const body = await (await fetch(uri)).blob();
    const result = await requireClient().functions.invoke(`upload-rescue-media?report=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}&alt=${encodeURIComponent(alt)}`,
      { body, headers: { 'Content-Type': body.type || 'image/jpeg' } });
    if (result.error) {
      const response = await result.error.context?.json?.().catch(() => null);
      throw new Error(response?.error?.message ?? result.error.message);
    }
  },
};
// Sample-workspace changes made through these calls persist on the device.
persistDemoChanges(rescueApi);
