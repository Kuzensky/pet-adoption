import { describe, expect, it } from 'vitest';
import { quarantinePetMedia } from '../src/modules/pets/mediaSafety';
import type { Pet } from '../src/modules/pets/types';

describe('pet media quarantine', () => {
  const media = [{ path: 'example.jpg', alt_text: 'Example' }] as Pet['media'];

  it('hides media for the misfiled listing before URL signing', () => {
    const pet = { id: '86925bde-0eb2-4b0b-98cc-ce948a0f662f', media } as Pet;
    expect(quarantinePetMedia(pet).media).toEqual([]);
    expect(pet.media).toBe(media);
  });

  it('leaves approved listings unchanged', () => {
    const pet = { id: 'another-listing', media } as Pet;
    expect(quarantinePetMedia(pet)).toBe(pet);
  });
});
