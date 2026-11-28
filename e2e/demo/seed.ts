// Creates the demo users, groups and roles when they are missing, then fresh
// demo requests driven through the real flows (so approvals and SLAs are real).
import {randomUUID} from 'node:crypto';
import {ServiceNow, waitFor, sleep} from '../src/sn.ts';
import {GROUPS, USERS} from './baseline.ts';

const LEGAL_REQUEST = 'x_2324809_legal_request';
const LEGAL_TASK = 'x_2324809_legal_task';
const APPROVAL = 'sysapproval_approver';
const ASSET = 'alm_hardware';
const HARDWARE_ITEM = 'Hardware Device Request';
const EMAIL_DOMAIN = 'example.com';

const LEGAL_STATE = {AWAITING_APPROVAL: '10', AWAITING_REQUESTER: '11', IN_PROGRESS: '2', AWAITING_SIGNATURE: '12', CLOSED_COMPLETE: '3'};
const TASK_CLOSED = '3';
const RITM_PENDING = '-5';
const RITM_CLOSED_COMPLETE = '3';

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const newSysId = () => randomUUID().replace(/-/g, '');

// ---------- Baseline: users, groups, roles ----------

async function roleId(sn: ServiceNow, name: string): Promise<string> {
  const row = (await sn.query('sys_user_role', `name=${name}`, ['sys_id']))[0];
  if (!row) throw new Error(`Role ${name} not found. Install the apps first.`);
  return row.sys_id;
}

async function ensure(sn: ServiceNow, table: string, query: string, data: Record<string, unknown>, label: string, log: string[]): Promise<string> {
  const found = (await sn.query(table, query, ['sys_id']))[0];
  if (found) return found.sys_id;
  const res = await sn.insert(table, data);
  if (!res.ok) throw new Error(`Could not create ${label} (${res.status})`);
  log.push(label);
  return res.json.result.sys_id;
}

export async function ensureBaseline(sn: ServiceNow): Promise<string[]> {
  const created: string[] = [];
  const ids = new Map<string, string>();

  for (const u of USERS) {
    ids.set(u.user_name, await ensure(sn, 'sys_user', `user_name=${u.user_name}`, {
      user_name: u.user_name,
      first_name: u.first_name,
      last_name: u.last_name,
      title: u.title ?? '',
      email: `${u.user_name}@${EMAIL_DOMAIN}`,
      web_service_access_only: String(Boolean(u.web_service_access_only))
    }, `user ${u.user_name}`, created));
  }
  for (const u of USERS) {
    const id = ids.get(u.user_name)!;
    if (u.manager) {
      const current = await sn.get('sys_user', id, ['manager']);
      if (current?.manager !== ids.get(u.manager)) {
        await sn.patch('sys_user', id, {manager: ids.get(u.manager)});
        created.push(`manager of ${u.user_name} = ${u.manager}`);
      }
    }
    for (const role of u.roles ?? []) {
      const r = await roleId(sn, role);
      await ensure(sn, 'sys_user_has_role', `user=${id}^role=${r}^inherited=false`, {user: id, role: r}, `role ${role} for ${u.user_name}`, created);
    }
  }
  for (const g of GROUPS) {
    const groupId = await ensure(sn, 'sys_user_group', `name=${g.name}`, {
      name: g.name,
      description: g.description,
      manager: g.manager ? ids.get(g.manager) : ''
    }, `group ${g.name}`, created);
    for (const member of g.members) {
      const userId = ids.get(member)!;
      await ensure(sn, 'sys_user_grmember', `group=${groupId}^user=${userId}`, {group: groupId, user: userId}, `${member} in ${g.name}`, created);
    }
    for (const role of g.roles ?? []) {
      const r = await roleId(sn, role);
      await ensure(sn, 'sys_group_has_role', `group=${groupId}^role=${r}`, {group: groupId, role: r}, `role ${role} for ${g.name}`, created);
    }
  }
  return created;
}

// ---------- Legal demo requests ----------

const L = {requester: 'sara.requester', other: 'ali.requester', manager: 'ahmad.manager', triage: 'rami.triage', counsel: 'dana.counsel'};

async function submitLegal(sn: ServiceNow, user: string, data: Record<string, string>, draft: boolean) {
  return sn.as(user, async () => {
    const sysId = newSysId();
    if (draft) await sn.attach(LEGAL_REQUEST, sysId, 'draft-agreement.txt', `Draft for: ${data.short_description}`);
    const res = await sn.insert(LEGAL_REQUEST, {sys_id: sysId, required_by: inDays(14), ...data});
    if (!res.ok) throw new Error(`Could not submit "${data.short_description}" (${res.status})`);
    return {sysId, number: res.json.result.number as string};
  });
}

const legalState = async (sn: ServiceNow, id: string) => (await sn.get(LEGAL_REQUEST, id, ['state', 'triage_decision']));

async function approveAsManager(sn: ServiceNow, id: string) {
  const a = await waitFor('manager approval', async () =>
    (await sn.query(APPROVAL, `sysapproval=${id}^state=requested^approver=${sn.userId(L.manager)}`, ['sys_id']))[0]);
  await sn.as(L.manager, () => sn.patch(APPROVAL, a.sys_id, {state: 'approved', comments: 'Approved.'}));
}

async function triage(sn: ServiceNow, id: string, decision: 'accept' | 'need_more_info', comments?: string) {
  await waitFor('triage step', async () => {
    const r = await legalState(sn, id);
    return r?.state === LEGAL_STATE.IN_PROGRESS && !r.triage_decision;
  });
  await sn.as(L.triage, () => sn.patch(LEGAL_REQUEST, id, comments ? {triage_decision: decision, comments} : {triage_decision: decision}));
}

async function assignCounsel(sn: ServiceNow, id: string) {
  await sleep(3000);
  await sn.as(L.triage, () => sn.patch(LEGAL_REQUEST, id, {assigned_to: sn.userId(L.counsel)}));
}

const openLegalTask = (sn: ServiceNow, id: string, type: string) =>
  waitFor(`${type} task`, async () => (await sn.query(LEGAL_TASK, `legal_request=${id}^task_type=${type}^active=true`, ['sys_id']))[0]);

async function closeReview(sn: ServiceNow, id: string, withOpinion: boolean) {
  const review = await openLegalTask(sn, id, 'review');
  await sn.as(L.counsel, async () => {
    if (withOpinion) await sn.attach(LEGAL_TASK, review.sys_id, 'legal-opinion.txt', 'Legal opinion: the proposed approach is acceptable.');
    await sn.patch(LEGAL_TASK, review.sys_id, {state: TASK_CLOSED, work_notes: 'Review done.'});
  });
}

const waitLegal = (sn: ServiceNow, id: string, state: string, label: string) =>
  waitFor(label, async () => (await legalState(sn, id))?.state === state);

// ---------- Hardware demo requests ----------

const H = {requester: 'ali.requester', laptopOwner: 'sara.requester', manager: 'ahmad.manager', fulfilment: 'khaled.fulfilment'};

async function orderHardware(sn: ServiceNow, user: string, modelNumber: string, justification: string) {
  const item = (await sn.query('sc_cat_item', `name=${HARDWARE_ITEM}`, ['sys_id']))[0];
  const model = (await sn.query('cmdb_hardware_product_model', `model_number=${modelNumber}`, ['sys_id', 'u_requestable_as']))[0];
  if (!item || !model) throw new Error(`Catalog item or model ${modelNumber} missing`);
  const res = await sn.as(user, () => sn.api('POST', `/api/sn_sc/servicecatalog/items/${item.sys_id}/order_now`, {
    sysparm_quantity: '1',
    variables: {device_type: model.u_requestable_as, model: model.sys_id, business_justification: justification, needed_by: inDays(10)}
  }));
  if (!res.ok) throw new Error(`Order of ${modelNumber} failed (${res.status})`);
  const ritm = await waitFor('requested item', async () => (await sn.query('sc_req_item', `request=${res.json.result.request_id}`, ['sys_id', 'number']))[0]);
  const a = await waitFor('manager approval', async () =>
    (await sn.query(APPROVAL, `sysapproval=${ritm.sys_id}^state=requested^approver=${sn.userId(H.manager)}`, ['sys_id']))[0]);
  await sn.as(H.manager, () => sn.patch(APPROVAL, a.sys_id, {state: 'approved', comments: 'Approved.'}));
  return {sysId: ritm.sys_id as string, number: ritm.number as string};
}

const openCatalogTask = (sn: ServiceNow, ritmId: string, group: string) =>
  waitFor(`${group} task`, async () => (await sn.query('sc_task', `request_item=${ritmId}^active=true^assignment_group.name=${group}`, ['sys_id']))[0], 90_000);

// ---------- Scenarios ----------

interface Scenario {
  label: string;
  run: (sn: ServiceNow) => Promise<string>;
}

const SCENARIOS: Scenario[] = [
  {label: 'Legal · Awaiting approval (NDA, Ahmad to approve)', run: async sn => {
    const r = await submitLegal(sn, L.requester, {request_type: 'nda', short_description: 'NDA with Acme Ltd for supplier pilot', counterparty: 'Acme Ltd', jurisdiction: 'local', confidentiality: 'normal'}, true);
    await waitLegal(sn, r.sysId, LEGAL_STATE.AWAITING_APPROVAL, 'awaiting approval');
    return r.number;
  }},
  {label: 'Legal · Awaiting requester (triage asked for more info)', run: async sn => {
    const r = await submitLegal(sn, L.requester, {request_type: 'legal_opinion', short_description: 'Opinion on customer data retention', jurisdiction: 'local', confidentiality: 'normal'}, false);
    await approveAsManager(sn, r.sysId);
    await triage(sn, r.sysId, 'need_more_info', 'Please share the current retention policy.');
    await waitLegal(sn, r.sysId, LEGAL_STATE.AWAITING_REQUESTER, 'awaiting requester');
    return r.number;
  }},
  {label: 'Legal · In progress (contract review with Dana)', run: async sn => {
    const r = await submitLegal(sn, L.requester, {request_type: 'contract_review', short_description: 'Services contract with Globex', counterparty: 'Globex', jurisdiction: 'local', confidentiality: 'normal', contract_value: '30000', contract_currency: 'USD'}, true);
    await approveAsManager(sn, r.sysId);
    await triage(sn, r.sysId, 'accept');
    await assignCounsel(sn, r.sysId);
    await openLegalTask(sn, r.sysId, 'review');
    return r.number;
  }},
  {label: 'Legal · In progress (High + Foreign: review and Compliance in parallel)', run: async sn => {
    const r = await submitLegal(sn, L.requester, {request_type: 'legal_opinion', short_description: 'Opinion on EU subsidiary data transfer', counterparty: 'Initech GmbH', jurisdiction: 'foreign', confidentiality: 'high'}, false);
    await approveAsManager(sn, r.sysId);
    await triage(sn, r.sysId, 'accept');
    await assignCounsel(sn, r.sysId);
    await openLegalTask(sn, r.sysId, 'compliance');
    return r.number;
  }},
  {label: 'Legal · Awaiting signature (Sara to upload the signed NDA)', run: async sn => {
    const r = await submitLegal(sn, L.requester, {request_type: 'nda', short_description: 'Mutual NDA with Initech', counterparty: 'Initech', jurisdiction: 'local', confidentiality: 'normal'}, true);
    await approveAsManager(sn, r.sysId);
    await triage(sn, r.sysId, 'accept');
    await assignCounsel(sn, r.sysId);
    await closeReview(sn, r.sysId, false);
    await waitLegal(sn, r.sysId, LEGAL_STATE.AWAITING_SIGNATURE, 'awaiting signature');
    return r.number;
  }},
  {label: 'Legal · Closed complete (legal opinion delivered)', run: async sn => {
    const r = await submitLegal(sn, L.requester, {request_type: 'legal_opinion', short_description: 'Opinion on marketing consent wording', jurisdiction: 'local', confidentiality: 'normal'}, false);
    await approveAsManager(sn, r.sysId);
    await triage(sn, r.sysId, 'accept');
    await assignCounsel(sn, r.sysId);
    await closeReview(sn, r.sysId, true);
    await waitLegal(sn, r.sysId, LEGAL_STATE.CLOSED_COMPLETE, 'closed complete');
    return r.number;
  }},
  {label: 'Legal · Awaiting approval (Ali, another requester, for visibility)', run: async sn => {
    const r = await submitLegal(sn, L.other, {request_type: 'nda', short_description: 'NDA with Umbrella Corp', counterparty: 'Umbrella Corp', jurisdiction: 'local', confidentiality: 'normal'}, true);
    await waitLegal(sn, r.sysId, LEGAL_STATE.AWAITING_APPROVAL, 'awaiting approval');
    return r.number;
  }},
  {label: 'Hardware · Delivered (Sara, monitor handed over, Stock System -1)', run: async sn => {
    const r = await orderHardware(sn, H.laptopOwner, 'S24A350H', 'Second screen for design work');
    const task = await openCatalogTask(sn, r.sysId, 'IT Fulfilment');
    await sn.as(H.fulfilment, () => sn.patch('sc_task', task.sys_id, {state: TASK_CLOSED}));
    await waitFor('closed complete', async () => (await sn.get('sc_req_item', r.sysId, ['state']))?.state === RITM_CLOSED_COMPLETE, 90_000);
    return r.number;
  }},
  {label: 'Hardware · In fulfilment (Ali, monitor reserved, task with IT Fulfilment)', run: async sn => {
    const r = await orderHardware(sn, H.requester, 'S27A750D', 'New starter');
    await waitFor('reserved device', async () => (await sn.query(ASSET, `request_line=${r.sysId}^substatus=reserved`, ['sys_id']))[0], 90_000);
    await openCatalogTask(sn, r.sysId, 'IT Fulfilment');
    return r.number;
  }},
  {label: 'Hardware · On hold (Ali, MacBook Air out of stock, Procurement task)', run: async sn => {
    const r = await orderHardware(sn, H.requester, 'MC966LL/A', 'Replacement laptop');
    await openCatalogTask(sn, r.sysId, 'Procurement');
    await waitFor('on hold', async () => (await sn.get('sc_req_item', r.sysId, ['state']))?.state === RITM_PENDING, 90_000);
    return r.number;
  }}
];

export async function seedRequests(sn: ServiceNow): Promise<void> {
  await sn.loadUsers([...new Set([...Object.values(L), ...Object.values(H)])]);
  for (const s of SCENARIOS) {
    const started = Date.now();
    const number = await s.run(sn);
    console.log(`   ✔ ${number}  ${s.label} (${Math.round((Date.now() - started) / 1000)}s)`);
  }
}
