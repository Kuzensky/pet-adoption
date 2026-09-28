import type { NavGroup, NavLink } from '../../components/Workspace';
import type { Role } from '../pets/types';

/**
 * Page title and supporting line for each dashboard view. The keys and labels
 * are exactly the views the dashboard already offered as tabs.
 */
export const views: Record<string, { title: string; subtitle: string }> = {
  applications: {
    title: 'My applications',
    subtitle: 'Every adoption you have started, and where it stands.',
  },
  reports: { title: 'My reports', subtitle: 'The private animal reports you have submitted.' },
  notifications: {
    title: 'Notifications',
    subtitle: 'Decisions, rescue updates, and access changes.',
  },
  pets: { title: 'Shelter pets', subtitle: 'Animal records and listing drafts in your care.' },
  review: { title: 'Application review', subtitle: 'Adoption applications awaiting human review.' },
  triage: { title: 'Rescue triage', subtitle: 'Private reports and volunteer assignments.' },
  approvals: {
    title: 'Listing approvals',
    subtitle: 'Listing drafts submitted for administrator approval.',
  },
  people: { title: 'People & access', subtitle: 'Volunteer requests and shelter role management.' },
  audit: {
    title: 'Audit & delivery',
    subtitle: 'Sensitive action history and notification health.',
  },
  assignments: {
    title: 'My assignments',
    subtitle: 'Rescue assignments offered to you by shelter staff.',
  },
};

/** The view the dashboard opens on for a given set of roles. */
export function defaultView(roles: Role[]): string {
  return roles.includes('admin')
    ? 'approvals'
    : roles.includes('staff')
      ? 'pets'
      : roles.includes('volunteer')
        ? 'assignments'
        : 'applications';
}

/** The same views, grouped by who they serve. Item labels are unchanged. */
export function dashboardGroups(roles: Role[]): NavGroup[] {
  const staff = roles.some((r) => r === 'staff' || r === 'admin');
  return [
    {
      label: 'You',
      items: [
        { key: 'applications', label: 'My applications', icon: 'document-text-outline' },
        { key: 'reports', label: 'My reports', icon: 'flag-outline' },
        { key: 'notifications', label: 'Notifications', icon: 'notifications-outline' },
      ],
    },
    ...(staff
      ? [
          {
            label: 'Shelter',
            items: [
              { key: 'pets', label: 'Shelter pets', icon: 'paw-outline' },
              { key: 'review', label: 'Application review', icon: 'clipboard-outline' },
              { key: 'triage', label: 'Rescue triage', icon: 'medkit-outline' },
            ],
          } as NavGroup,
        ]
      : []),
    ...(roles.includes('admin')
      ? [
          {
            label: 'Administration',
            items: [
              { key: 'approvals', label: 'Listing approvals', icon: 'checkmark-done-outline' },
              { key: 'people', label: 'People & access', icon: 'people-outline' },
              { key: 'audit', label: 'Audit & delivery', icon: 'shield-checkmark-outline' },
            ],
          } as NavGroup,
        ]
      : []),
    ...(roles.includes('volunteer')
      ? [
          {
            label: 'Volunteering',
            items: [{ key: 'assignments', label: 'My assignments', icon: 'hand-left-outline' }],
          } as NavGroup,
        ]
      : []),
  ];
}

/** Public destinations the dashboard header used to provide. */
export const workspaceLinks: NavLink[] = [
  { href: '/', label: 'Home', icon: 'home-outline' },
  { href: '/pets', label: 'Find a pet', icon: 'search-outline' },
  { href: '/activity', label: 'Activity', icon: 'time-outline' },
  { href: '/report', label: 'Report an animal', icon: 'alert-circle-outline' },
  { href: '/settings', label: 'Settings', icon: 'settings-outline' },
];
