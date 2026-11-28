// Removes the records the build and the E2E tests created, and puts the demo
// devices and Stock System back to their baseline. Users, groups and roles stay.
import {ServiceNow} from '../src/sn.ts';
import {ASSIGNED_DEVICES, DEVICE_TAG_PREFIX, TEST_DEVICE_PREFIX} from './baseline.ts';

const LEGAL_REQUEST = 'x_2324809_legal_request';
const LEGAL_TASK = 'x_2324809_legal_task';
const FOLLOW_UP = 'x_2324809_legal_approval_follow_up';
const CONSUMPTION = 'x_2324809_stock_0_consumption';
const STOCK = 'x_2324809_stock_0_stock_item';
const ASSET = 'alm_hardware';
const HARDWARE_ITEM = 'Hardware Device Request';
const ASSET_IN_USE = '1';
const ASSET_IN_STOCK = '6';
const ID_CHUNK = 80;
const PARALLEL = 8;

type Step = {label: string; table: string; ids: string[]};

export interface ResetPlan {
  steps: Step[];
  devices: {sysId: string; tag: string; change: Record<string, string>}[];
  stock: {sysId: string; model: string; from: number; to: number}[];
}

const chunks = (ids: string[]) => Array.from({length: Math.ceil(ids.length / ID_CHUNK)}, (_, i) => ids.slice(i * ID_CHUNK, (i + 1) * ID_CHUNK));

async function idsWhere(sn: ServiceNow, table: string, field: string, values: string[], extra = ''): Promise<string[]> {
  const out: string[] = [];
  for (const part of chunks(values)) {
    const rows = await sn.queryAll(table, `${field}IN${part.join(',')}${extra}`);
    out.push(...rows.map(r => r.sys_id));
  }
  return [...new Set(out)];
}

async function pool<T>(items: T[], work: (item: T) => Promise<unknown>): Promise<void> {
  let next = 0;
  await Promise.all(Array.from({length: PARALLEL}, async () => {
    while (next < items.length) await work(items[next++]);
  }));
}

export async function planReset(sn: ServiceNow): Promise<ResetPlan> {
  const ids = async (table: string, query: string) => (await sn.queryAll(table, query)).map(r => r.sys_id);

  const legalRequests = await ids(LEGAL_REQUEST, '');
  const legalTasks = await ids(LEGAL_TASK, '');

  const item = (await sn.query('sc_cat_item', `name=${HARDWARE_ITEM}`, ['sys_id']))[0]?.sys_id ?? '-';
  const ritmRows = await sn.queryAll('sc_req_item', `cat_item=${item}`, ['sys_id', 'request', 'number']);
  const ritms = ritmRows.map(r => r.sys_id);
  const requests = [...new Set(ritmRows.map(r => r.request).filter(Boolean))];
  const catalogTasks = await idsWhere(sn, 'sc_task', 'request_item', ritms);
  const numbers = ritmRows.map(r => r.number);
  const incidents: string[] = [];
  for (const part of chunks(numbers)) {
    const q = part.map(n => `short_descriptionLIKE${n}`).join('^OR');
    incidents.push(...(await sn.queryAll('incident', q)).map(r => r.sys_id));
  }

  const records = [...legalRequests, ...legalTasks, ...ritms, ...requests, ...catalogTasks, ...incidents];
  const approvals = await idsWhere(sn, 'sysapproval_approver', 'sysapproval', [...legalRequests, ...ritms, ...requests]);
  const everything = [...records, ...approvals];

  const steps: Step[] = [
    {label: 'Flow runs on these records', table: 'sys_flow_context', ids: await idsWhere(sn, 'sys_flow_context', 'source_record', records)},
    {label: 'Approval follow-ups (L-14)', table: FOLLOW_UP, ids: await ids(FOLLOW_UP, '')},
    {label: 'Group approvals', table: 'sysapproval_group', ids: await idsWhere(sn, 'sysapproval_group', 'parent', records)},
    {label: 'Approvals', table: 'sysapproval_approver', ids: approvals},
    {label: 'SLAs', table: 'task_sla', ids: await idsWhere(sn, 'task_sla', 'task', records)},
    {label: 'Emails', table: 'sys_email', ids: await idsWhere(sn, 'sys_email', 'instance', everything)},
    {label: 'Attachments', table: 'sys_attachment', ids: await idsWhere(sn, 'sys_attachment', 'table_sys_id', everything)},
    {label: 'Comments and work notes', table: 'sys_journal_field', ids: await idsWhere(sn, 'sys_journal_field', 'element_id', everything)},
    {label: 'Legal tasks', table: LEGAL_TASK, ids: legalTasks},
    {label: 'Legal requests', table: LEGAL_REQUEST, ids: legalRequests},
    {label: 'Hardware catalog tasks', table: 'sc_task', ids: catalogTasks},
    {label: 'Hardware follow-up incidents', table: 'incident', ids: incidents},
    {label: 'Hardware requested items', table: 'sc_req_item', ids: ritms},
    {label: 'Hardware requests (REQ)', table: 'sc_request', ids: requests},
    {label: 'Stock System consumption log', table: CONSUMPTION, ids: await ids(CONSUMPTION, '')},
    {label: 'Test devices (STK-E2E-*)', table: ASSET, ids: await ids(ASSET, `asset_tagSTARTSWITH${TEST_DEVICE_PREFIX}`)}
  ];

  const users = await sn.query('sys_user', `user_nameIN${Object.values(ASSIGNED_DEVICES).join(',')}`, ['sys_id', 'user_name']);
  const userId = (name: string) => users.find(u => u.user_name === name)?.sys_id ?? '';
  const tags = Object.keys(ASSIGNED_DEVICES).join(',');
  const deviceRows = await sn.queryAll(ASSET,
    `asset_tagSTARTSWITH${DEVICE_TAG_PREFIX}^asset_tagNOT LIKE${TEST_DEVICE_PREFIX}^NQasset_tagIN${tags}`,
    ['sys_id', 'asset_tag', 'install_status', 'substatus', 'assigned_to', 'request_line', 'model']);

  const devices: ResetPlan['devices'] = [];
  for (const d of deviceRows) {
    const owner = ASSIGNED_DEVICES[d.asset_tag];
    const want: Record<string, string> = owner
      ? {install_status: ASSET_IN_USE, substatus: '', assigned_to: userId(owner), request_line: ''}
      : {install_status: ASSET_IN_STOCK, substatus: 'available', assigned_to: '', request_line: ''};
    const change = Object.fromEntries(Object.entries(want).filter(([k, v]) => (d[k] ?? '') !== v));
    if (Object.keys(change).length) devices.push({sysId: d.sys_id, tag: d.asset_tag, change});
  }

  // Stock System = the demo devices that will be in stock after the reset.
  const inStock = new Map<string, number>();
  for (const d of deviceRows) {
    if (ASSIGNED_DEVICES[d.asset_tag] || !d.asset_tag.startsWith(DEVICE_TAG_PREFIX)) continue;
    inStock.set(d.model, (inStock.get(d.model) ?? 0) + 1);
  }
  const models = await sn.query('cmdb_hardware_product_model', 'u_requestable_asISNOTEMPTY', ['sys_id', 'model_number']);
  const stockRows = await sn.query(STOCK, '', ['sys_id', 'model_number', 'quantity_available']);
  const stock: ResetPlan['stock'] = [];
  for (const row of stockRows) {
    const model = models.find(m => m.model_number === row.model_number);
    const to = model ? inStock.get(model.sys_id) ?? 0 : Number(row.quantity_available);
    if (Number(row.quantity_available) !== to) stock.push({sysId: row.sys_id, model: row.model_number, from: Number(row.quantity_available), to});
  }

  return {steps, devices, stock};
}

export function describeReset(plan: ResetPlan): string {
  const lines = plan.steps.map(s => `  ${String(s.ids.length).padStart(5)}  ${s.label}`);
  lines.push(`  ${String(plan.devices.length).padStart(5)}  Demo devices put back to baseline`);
  plan.devices.forEach(d => lines.push(`           ${d.tag}: ${Object.entries(d.change).map(([k, v]) => `${k}=${v || '(empty)'}`).join(', ')}`));
  lines.push(`  ${String(plan.stock.length).padStart(5)}  Stock System quantities aligned`);
  plan.stock.forEach(s => lines.push(`           ${s.model}: ${s.from} -> ${s.to}`));
  return lines.join('\n');
}

export async function runReset(sn: ServiceNow, plan: ResetPlan): Promise<void> {
  for (const step of plan.steps) {
    if (!step.ids.length) continue;
    let failed = 0;
    await pool(step.ids, async id => { if (!(await sn.remove(step.table, id))) failed++; });
    console.log(`   ✔ ${step.label}: ${step.ids.length - failed} removed${failed ? `, ${failed} failed` : ''}`);
  }
  for (const d of plan.devices) await sn.patch(ASSET, d.sysId, d.change);
  if (plan.devices.length) console.log(`   ✔ ${plan.devices.length} demo devices back to baseline`);
  for (const s of plan.stock) await sn.patch(STOCK, s.sysId, {quantity_available: String(s.to)});
  if (plan.stock.length) console.log(`   ✔ ${plan.stock.length} Stock System quantities aligned`);
}
