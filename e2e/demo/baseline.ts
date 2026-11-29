// The demo world the build needs. Reset keeps it, seed creates what is missing.

export interface DemoUser {
  user_name: string;
  first_name: string;
  last_name: string;
  title?: string;
  manager?: string;
  roles?: string[];
  web_service_access_only?: boolean;
}

export interface DemoGroup {
  name: string;
  description: string;
  manager?: string;
  members: string[];
  roles?: string[];
}

export const USERS: DemoUser[] = [
  {user_name: 'noor.director', first_name: 'Noor', last_name: 'Director', title: 'Operations Director', roles: ['approver_user']},
  {user_name: 'ahmad.manager', first_name: 'Ahmad', last_name: 'Manager', title: 'Line Manager', manager: 'noor.director', roles: ['approver_user', 'sn_request_approver_read']},
  {user_name: 'sara.requester', first_name: 'Sara', last_name: 'Requester', title: 'Employee', manager: 'ahmad.manager'},
  {user_name: 'ali.requester', first_name: 'Ali', last_name: 'Requester', title: 'Employee', manager: 'ahmad.manager'},
  {user_name: 'rami.triage', first_name: 'Rami', last_name: 'Triage', title: 'Legal Triage Officer'},
  {user_name: 'lina.triage', first_name: 'Lina', last_name: 'Triage', title: 'Legal Triage Officer'},
  {user_name: 'dana.counsel', first_name: 'Dana', last_name: 'Counsel', title: 'Legal Counsel'},
  {user_name: 'khaled.counsel', first_name: 'Khaled', last_name: 'Counsel', title: 'Legal Counsel'},
  {user_name: 'nour.compliance', first_name: 'Nour', last_name: 'Compliance', title: 'Compliance Officer'},
  {user_name: 'tariq.compliance', first_name: 'Tariq', last_name: 'Compliance', title: 'Compliance Officer'},
  {user_name: 'layla.gc', first_name: 'Layla', last_name: 'General Counsel', title: 'General Counsel'},
  {user_name: 'samir.gc', first_name: 'Samir', last_name: 'Deputy GC', title: 'Deputy General Counsel'},
  {user_name: 'yousef.finance', first_name: 'Yousef', last_name: 'Finance', title: 'Finance Approver'},
  {user_name: 'fatima.finance', first_name: 'Fatima', last_name: 'Finance', title: 'Finance Approver'},
  {user_name: 'hassan.itmanager', first_name: 'Hassan', last_name: 'ITManager', title: 'IT Manager'},
  {user_name: 'khaled.fulfilment', first_name: 'Khaled', last_name: 'Fulfilment', title: 'IT Fulfilment', roles: ['itil']},
  {user_name: 'lina.procurement', first_name: 'Lina', last_name: 'Procurement', title: 'Procurement', roles: ['itil']},
  // Password is set by hand on the instance and stored in the Stock System credential.
  {user_name: 'stock.integration', first_name: 'Stock', last_name: 'Integration', roles: ['x_2324809_stock_0.integration'], web_service_access_only: true}
];

export const GROUPS: DemoGroup[] = [
  {name: 'Legal Triage', description: 'Reviews and triages Legal requests', members: ['rami.triage', 'lina.triage'], roles: ['x_2324809_legal.triage']},
  {name: 'Legal Counsel', description: 'Lawyers who review, draft and finalise Legal requests assigned to them', members: ['dana.counsel', 'khaled.counsel'], roles: ['x_2324809_legal.counsel']},
  {name: 'Compliance', description: 'Runs compliance checks on high-confidentiality Legal requests', members: ['nour.compliance', 'tariq.compliance'], roles: ['x_2324809_legal.compliance']},
  {name: 'General Counsel', description: 'Approves foreign-jurisdiction or high-confidentiality Legal requests', members: ['layla.gc', 'samir.gc'], roles: ['x_2324809_legal.general_counsel', 'approver_user']},
  {name: 'Finance Approvers', description: 'Approves Legal contracts above the Finance threshold (USD)', members: ['yousef.finance', 'fatima.finance'], roles: ['approver_user']},
  {name: 'IT Managers', description: 'Approves a second device of the same type (Request 2, A-03).', manager: 'hassan.itmanager', members: ['hassan.itmanager'], roles: ['approver_user', 'sn_request_approver_read']},
  {name: 'IT Fulfilment', description: 'Prepares and hands over hardware (Request 2).', manager: 'khaled.fulfilment', members: ['khaled.fulfilment']},
  {name: 'Procurement', description: 'Orders hardware that is out of stock (Request 2).', members: ['lina.procurement']}
];

// Demo devices are tagged STK-<model>-<n>. Every one of them is back in stock
// after a reset, except the ones listed here.
export const DEVICE_TAG_PREFIX = 'STK-';
export const TEST_DEVICE_PREFIX = 'STK-E2E-';
export const ASSIGNED_DEVICES: Record<string, string> = {
  'P1000-SARA': 'sara.requester',   // Sara's laptop: a second laptop needs the IT manager
  'STK-MC966LLA-1': 'noor.director' // keeps MacBook Air out of stock for the Procurement demo
};
