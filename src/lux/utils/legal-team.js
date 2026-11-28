import {LEGAL_TEAM_ROLES} from './legal-request.js';

const ALLOWED_ROLES = new Set([...LEGAL_TEAM_ROLES, 'admin']);

export function isLegalTeamMember(user) {
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  return roles.some(role => ALLOWED_ROLES.has(typeof role === 'string' ? role : role?.name));
}
