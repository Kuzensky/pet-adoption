import type { Role } from '../pets/types';

export type ShelterMembership = { organization_id: string; role: Role };
export type Identity = {
  id: string;
  email?: string;
  name: string;
  roles: Role[];
  memberships: ShelterMembership[];
  isGuest: boolean;
  mergedInto?: string | null;
};

export function rolesForShelter(memberships: ShelterMembership[], shelterId: string | null): Role[] {
  return ['adopter', ...new Set(memberships
    .filter(m => m.organization_id === shelterId && m.role !== 'adopter')
    .map(m => m.role))];
}

export function projectIdentity(user: Identity | null, demo: boolean, role: Role,
  shelterId: string | null): Identity | null {
  if (!user) return null;
  return { ...user, roles: demo
    ? role === 'adopter' ? ['adopter'] : ['adopter', role]
    : rolesForShelter(user.memberships, shelterId) };
}
