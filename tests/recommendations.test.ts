import { describe,it,expect } from 'vitest';
import { suggestSamplePets,suggestionReason } from '../src/modules/pets/recommendations';
import type {Pet} from '../src/modules/pets/types';
const pet=(id:string,species:Pet['species'],age_group:Pet['age_group'],size:Pet['size'],availability:Pet['availability']='in_care')=>
  ({id,name:id,species,age_group,size,availability,status:'published'} as Pet);
describe('explainable pet preferences',()=>{
  it('prioritizes preferred species, then age and size, without mutating the catalog',()=>{
    const pets=[pet('young dog','dog','young','large'),pet('adult cat','cat','adult','large'),pet('older cat','cat','senior','small'),pet('reserved cat','cat','senior','small','on_hold')];
    const suggestions=suggestSamplePets(pets,{species:['cat'],pet_ages:['senior'],pet_sizes:['small']});
    expect(suggestions.map(s=>s.pet.id)).toEqual(['older cat','adult cat','young dog']);
    expect(suggestions[0].matches).toEqual(['species','age','size']);expect(pets).toHaveLength(4);
  });
  it('explains only the attributes that actually matched',()=>{
    expect(suggestionReason({pet:pet('cat','cat','senior','small'),matches:['age','size']})).toBe('Matches your preference for a small, older pet.');
    expect(suggestionReason({pet:pet('dog','dog','young','large'),matches:['species']})).toBe('Matches your preference for dogs.');
  });
  it('does not describe no-preference results as matches or eligibility decisions',()=>{
    const rows=suggestSamplePets([pet('first','dog','adult','medium'),pet('second','cat','senior','small')],{species:[],pet_ages:[],pet_sizes:[]});
    expect(rows.every(row=>row.matches.length===0)).toBe(true);
    expect(suggestionReason(rows[0])).toBe('Available for adoption. Explore their profile and care needs.');
  });
});
