import { describe, expect, it } from 'vitest';
import { projectIdentity, rolesForShelter, type Identity } from '../src/modules/auth/identity';

const user: Identity = {
  id: 'adopter', name: 'Alex', isGuest: true, roles: ['adopter'],
  memberships: [
    { organization_id: 'happy-tails', role: 'staff' },
    { organization_id: 'bayside', role: 'volunteer' },
  ],
};

describe('shelter identity boundary', () => {
  it('selects only the memberships of the active shelter', () => {
    expect(rolesForShelter(user.memberships, 'happy-tails')).toEqual(['adopter', 'staff']);
    expect(rolesForShelter(user.memberships, 'bayside')).toEqual(['adopter', 'volunteer']);
    expect(rolesForShelter(user.memberships, 'another-shelter')).toEqual(['adopter']);
    expect(rolesForShelter(user.memberships, null)).toEqual(['adopter']);
  });
  it('never grants a selected demo role in the live workspace', () => {
    expect(projectIdentity(user, false, 'admin', 'bayside')?.roles).toEqual(['adopter', 'volunteer']);
  });
  it('restores the real identity when leaving the sample workspace', () => {
    expect(projectIdentity(user, true, 'admin', 'bayside')?.roles).toEqual(['adopter', 'admin']);
    expect(projectIdentity(user, false, 'admin', 'bayside')?.roles).toEqual(['adopter', 'volunteer']);
    expect(user.roles).toEqual(['adopter']);
    expect(projectIdentity(user, false, 'admin', 'bayside')?.isGuest).toBe(true);
  });
  it('does not fabricate an authenticated identity', () => {
    expect(projectIdentity(null, true, 'admin', 'bayside')).toBeNull();
  });
});
