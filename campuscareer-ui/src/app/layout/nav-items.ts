import { Role } from '../core/models';

/** One navigation tab and the roles that may see it. `icon` is a name from shared/icon.ts. */
export interface NavItem {
  label: string;
  path: string;
  icon: string;
  roles: Role[];
}

const ALL: Role[] = ['STUDENT', 'ALUMNI', 'ADMIN', 'TEACHER'];
/** Classroom and Prep live in classroom-prep-service; alumni have no access there. */
const LEARNING: Role[] = ['STUDENT', 'TEACHER', 'ADMIN'];

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: 'home', roles: ALL },
  { label: 'Classroom', path: '/classroom', icon: 'book', roles: LEARNING },
  { label: 'Prep', path: '/prep', icon: 'list', roles: LEARNING },
  { label: 'Profile', path: '/profile', icon: 'user', roles: ALL },
  { label: 'Directory', path: '/directory', icon: 'users', roles: ALL },
  { label: 'Mentors', path: '/mentors', icon: 'star', roles: ['STUDENT'] },
  { label: 'Resume', path: '/resume', icon: 'file', roles: ['STUDENT', 'ALUMNI'] },
  { label: 'Referrals', path: '/referrals', icon: 'swap', roles: ['STUDENT', 'ALUMNI'] },
  { label: 'Career Q&A', path: '/ask', icon: 'chat', roles: ALL },
  { label: 'Users', path: '/admin/users', icon: 'settings', roles: ['ADMIN'] },
  { label: 'Import', path: '/admin/import', icon: 'upload', roles: ['ADMIN'] },
  { label: 'Knowledge', path: '/admin/knowledge', icon: 'book', roles: ['ADMIN'] },
  { label: 'Audit log', path: '/admin/audit', icon: 'list', roles: ['ADMIN'] },
  { label: 'AI calls', path: '/admin/ai-calls', icon: 'pulse', roles: ['ADMIN'] },
];
