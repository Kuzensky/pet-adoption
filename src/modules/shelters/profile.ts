import { z } from 'zod';
import type { Shelter } from '../pets/types';
export const shelterProfileSchema=z.object({
  name:z.string().trim().min(1,'Enter the shelter name.').max(120),city:z.string().trim().max(80),address:z.string().trim().max(200),
  phone:z.string().trim().max(40),email:z.union([z.literal(''),z.email('Enter a valid public email address.').max(120)]),
  description:z.string().trim().max(600),opening_hours:z.string().trim().max(1000),
  adoption_requirements:z.string().trim().max(3000),adoption_process:z.string().trim().max(3000),
});
export type ShelterProfileInput=z.infer<typeof shelterProfileSchema>;
export function shelterProfileValues(shelter:Shelter):ShelterProfileInput{
  return {name:shelter.name,city:shelter.city??'',address:shelter.address??'',phone:shelter.phone??'',email:shelter.email??'',description:shelter.description??'',
    opening_hours:shelter.opening_hours??'',adoption_requirements:shelter.adoption_requirements??'',adoption_process:shelter.adoption_process??''};
}
