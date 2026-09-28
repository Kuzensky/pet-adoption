export const contributors = ['Christian Nayre', 'John Alcaraz'] as const;

export function normalizeDisplayName(value: string) {
  const name = value.trim().replace(/\s+/g, ' ');
  if (!name) throw new Error('Enter your name.');
  if (name.length > 100) throw new Error('Use 100 characters or fewer.');
  return name;
}
