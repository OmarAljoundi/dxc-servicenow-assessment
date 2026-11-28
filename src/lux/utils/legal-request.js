// Shared Legal Service names and choice values (compare values, not labels).

export const REQUEST_TABLE = 'x_2324809_legal_request';
export const TASK_TABLE = 'x_2324809_legal_task';

// Requester views on the instance.
export const VIEWS = {
  NEW_REQUEST: 'requester',
  LIST: 'requester',
  DETAIL: 'requester_detail'
};

// x_2324809_legal_request.state choice values.
export const REQUEST_STATE = {
  SUBMITTED: '1',
  IN_PROGRESS: '2',
  CLOSED_COMPLETE: '3',
  CLOSED_REJECTED: '4',
  CANCELLED: '7',
  AWAITING_APPROVAL: '10',
  AWAITING_REQUESTER: '11',
  AWAITING_SIGNATURE: '12'
};

export const TASK_TYPE_SIGNATURE = 'signature';

export const DRAFT_REQUEST_TYPES = ['nda', 'contract_review'];

// Built-in "Me" dynamic filter (same sys_id on every instance).
const ME = 'DYNAMIC90d1921e5f510100a9ad2572f2b477fe';
export const isMe = field => `${field}${ME}`;

export const REQUESTER_RECORD_APIS = ['form', 'actions', 'activity', 'attachments'];

export const SYS_ID_PATTERN = /^[0-9a-f]{32}$/;

export const SLA_TABLE = 'task_sla';

export const LEGAL_TEAM_ROLES = [
  'x_2324809_legal.triage',
  'x_2324809_legal.counsel',
  'x_2324809_legal.compliance',
  'x_2324809_legal.general_counsel'
];

export const WORKSPACE_STAGES = [
  REQUEST_STATE.SUBMITTED,
  REQUEST_STATE.AWAITING_APPROVAL,
  REQUEST_STATE.AWAITING_REQUESTER,
  REQUEST_STATE.IN_PROGRESS,
  REQUEST_STATE.AWAITING_SIGNATURE
];

export const AT_RISK_PERCENTAGE = 75;

export const platformRecordPath = sysId =>
  `/now/nav/ui/classic/params/target/${REQUEST_TABLE}.do%3Fsys_id%3D${sysId}`;
