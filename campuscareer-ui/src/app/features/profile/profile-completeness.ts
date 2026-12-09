import { ProfileResponse } from '../../core/models';

/**
 * A simple score of how complete a profile is (computed in the browser, not by the API).
 * Each check is worth the same; returns 0..100 plus the list of missing items.
 */
export function profileCompleteness(p: ProfileResponse | null): { percent: number; missing: string[] } {
  if (!p) return { percent: 0, missing: ['Create your profile'] };
  const checks: [boolean, string][] = [
    [!!p.fullName, 'Full name'],
    [!!p.headline, 'Headline'],
    [!!p.bio, 'Bio'],
    [!!p.department, 'Department'],
    [!!p.graduationYear, 'Graduation year'],
    [!!p.linkedinUrl, 'LinkedIn URL'],
    [p.skills.length >= 3, 'At least 3 skills'],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter(([ok]) => !ok).map(([, label]) => label),
  };
}
