import {ServiceNow, waitFor, sleep} from './sn.ts';
import {Suite, Check} from './harness.ts';

const ITEM_NAME = 'Hardware Device Request';
const RITM = 'sc_req_item';
const ASSET = 'alm_hardware';
const STOCK = 'x_2324809_stock_0_stock_item';
const APPROVAL = 'sysapproval_approver';

const RITM_STATE = {CLOSED_COMPLETE: '3', CLOSED_INCOMPLETE: '4', PENDING: '-5'};
const ASSET_IN_USE = '1';
const ASSET_IN_STOCK = '6';
const ASSET_RETIRED = '7';
const TASK_CLOSED = '3';

const OUT_OF_STOCK_MODEL = 'MC966LL/A';
const SECOND_DEVICE_TYPE = 'laptop';

export const HW_USERS = {
  requester: 'ali.requester',
  laptopOwner: 'sara.requester',
  manager: 'ahmad.manager',
  itManager: 'hassan.itmanager',
  fulfilment: 'khaled.fulfilment',
  procurement: 'lina.procurement'
};
const U = HW_USERS;

interface Model {
  sysId: string;
  number: string;
  type: string;
}

let itemId = '';
const models = new Map<string, Model>();

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const stamp = () => Date.now().toString(36).toUpperCase();

export async function prepareHardware(sn: ServiceNow): Promise<void> {
  await sn.loadUsers(Object.values(U));
  const items = await sn.query('sc_cat_item', `name=${ITEM_NAME}`, ['sys_id']);
  if (!items.length) throw new Error(`Catalog item "${ITEM_NAME}" not found`);
  itemId = items[0].sys_id;
  const rows = await sn.query('cmdb_hardware_product_model', 'u_requestable_asISNOTEMPTY', ['sys_id', 'model_number', 'u_requestable_as']);
  rows.forEach(r => models.set(r.model_number, {sysId: r.sys_id, number: r.model_number, type: r.u_requestable_as}));
}

const typesInUse = async (sn: ServiceNow, user: string) => {
  const rows = await sn.query(ASSET, `assigned_to=${sn.userId(user)}^install_status=${ASSET_IN_USE}`, ['model.ref_cmdb_hardware_product_model.u_requestable_as']);
  return new Set(rows.map(r => r['model.ref_cmdb_hardware_product_model.u_requestable_as']));
};

const availableAssets = (sn: ServiceNow, model: Model) =>
  sn.query(ASSET, `model=${model.sysId}^install_status=${ASSET_IN_STOCK}^substatus=available`, ['sys_id', 'asset_tag', 'model_category']);

async function stockQty(sn: ServiceNow, modelNumber: string) {
  const rows = await sn.query(STOCK, `model_number=${modelNumber}`, ['sys_id', 'quantity_available', 'last_request']);
  return rows[0];
}

async function returnToStock(sn: ServiceNow, assetId: string, modelNumber: string) {
  await sn.patch(ASSET, assetId, {install_status: ASSET_IN_STOCK, substatus: 'available', assigned_to: '', request_line: ''});
  const stock = await stockQty(sn, modelNumber);
  await sn.patch(STOCK, stock.sys_id, {quantity_available: String(Number(stock.quantity_available) + 1)});
}

async function pickInStockModel(sn: ServiceNow, skipTypes: Set<string>) {
  for (const model of models.values()) {
    if (skipTypes.has(model.type) || model.number === OUT_OF_STOCK_MODEL) continue;
    const stock = await stockQty(sn, model.number);
    if ((await availableAssets(sn, model)).length && Number(stock?.quantity_available) > 0) return model;
  }
  throw new Error('No in-stock model left for this requester. Re-run the demo data setup.');
}

async function order(sn: ServiceNow, user: string, model: Model, justification: string) {
  const res = await sn.as(user, () => sn.api('POST', `/api/sn_sc/servicecatalog/items/${itemId}/order_now`, {
    sysparm_quantity: '1',
    variables: {device_type: model.type, model: model.sysId, business_justification: justification, needed_by: inDays(10)}
  }));
  if (!res.ok) throw new Error(`Order failed (${res.status}) ${JSON.stringify(res.json).slice(0, 200)}`);
  const requestId = res.json.result.request_id;
  const ritm = await waitFor('requested item', async () => (await sn.query(RITM, `request=${requestId}`, ['sys_id', 'number']))[0]);
  return {requestId, ritmId: ritm.sys_id as string, ritm: ritm.number as string};
}

async function approval(sn: ServiceNow, ritmId: string, approver: string, timeout = 60_000) {
  return waitFor(`approval for ${approver}`, async () => {
    const rows = await sn.query(APPROVAL, `sysapproval=${ritmId}^state=requested`, ['sys_id', 'approver']);
    return rows.find(r => r.approver === sn.userId(approver));
  }, timeout);
}

async function decide(sn: ServiceNow, ritmId: string, approver: string, state: 'approved' | 'rejected', comments?: string) {
  const a = await approval(sn, ritmId, approver);
  return sn.as(approver, () => sn.patch(APPROVAL, a.sys_id, comments ? {state, comments} : {state}));
}

async function approveAll(sn: ServiceNow, c: Check, ritmId: string) {
  c.ok((await decide(sn, ritmId, U.manager, 'approved')).ok, 'Line manager approves');
  await sleep(5000);
  const it = await sn.query(APPROVAL, `sysapproval=${ritmId}^state=requested^approver=${sn.userId(U.itManager)}`, ['sys_id']);
  if (it.length) c.ok((await decide(sn, ritmId, U.itManager, 'approved')).ok, 'IT manager approves (second device)');
}

const reservedAsset = (sn: ServiceNow, ritmId: string) =>
  waitFor('reserved device', async () => (await sn.query(ASSET, `request_line=${ritmId}^substatus=reserved`, ['sys_id', 'asset_tag', 'serial_number']))[0], 90_000);

const openTask = (sn: ServiceNow, ritmId: string, group: string) =>
  waitFor(`${group} task`, async () => (await sn.query('sc_task', `request_item=${ritmId}^active=true^assignment_group.name=${group}`, ['sys_id', 'number', 'short_description']))[0], 90_000);

const ritmState = async (sn: ServiceNow, ritmId: string) => (await sn.get(RITM, ritmId, ['state']))?.state;

const journal = (sn: ServiceNow, id: string, element: string) =>
  sn.query('sys_journal_field', `element_id=${id}^element=${element}^ORDERBYDESCsys_created_on`, ['value']);

const waitEmail = (sn: ServiceNow, ids: string[], pattern: RegExp, label: string) =>
  waitFor(label, async () => (await sn.query('sys_email', `instanceIN${ids.join(',')}`, ['subject', 'body'])).find(e => pattern.test(e.subject) || pattern.test(e.body)), 60_000);

export async function hardwareTests(suite: Suite, sn: ServiceNow): Promise<void> {
  await suite.test('Hardware: in stock, first device, full fulfilment', ['A-01', 'A-02', 'A-03', 'A-10', 'A-11', 'A-12', 'A-16', 'A-20', 'A-24'], async c => {
    const owned = await typesInUse(sn, U.requester);
    const model = await pickInStockModel(sn, owned);
    const before = await stockQty(sn, model.number);
    c.note(`${U.requester} orders ${model.type} ${model.number} (Stock System qty ${before.quantity_available})`);
    const {ritmId, ritm} = await order(sn, U.requester, model, 'New starter');
    c.ok(ritm, `Requested item ${ritm}`);

    c.ok((await decide(sn, ritmId, U.manager, 'approved')).ok, 'Line manager approves');
    await sleep(5000);
    const it = await sn.query(APPROVAL, `sysapproval=${ritmId}^approver=${sn.userId(U.itManager)}`, ['sys_id']);
    c.ok(!it.length, 'First device: no IT manager approval');

    const asset = await reservedAsset(sn, ritmId);
    c.ok(true, `Stock check found and reserved ${asset.asset_tag}`);
    const task = await openTask(sn, ritmId, 'IT Fulfilment');
    c.ok(task.short_description.includes(asset.asset_tag), `Fulfilment task ${task.number} names the device`);

    c.ok((await sn.as(U.fulfilment, () => sn.patch('sc_task', task.sys_id, {state: TASK_CLOSED}))).ok, 'IT Fulfilment completes the task');
    await waitFor('closed complete', async () => (await ritmState(sn, ritmId)) === RITM_STATE.CLOSED_COMPLETE, 90_000);
    const handed = await sn.get(ASSET, asset.sys_id, ['install_status', 'assigned_to']);
    c.ok(handed?.install_status === ASSET_IN_USE && handed.assigned_to === sn.userId(U.requester), 'Device is In use and assigned to the requester');

    const comments = await journal(sn, ritmId, 'comments');
    c.ok(comments.some(j => j.value.includes(asset.asset_tag) && j.value.includes(asset.serial_number)), 'Requester sees asset tag and serial number on the request');

    const after = await waitFor('stock updated', async () => {
      const s = await stockQty(sn, model.number);
      return s.last_request === ritm ? s : null;
    }, 60_000);
    c.ok(Number(after.quantity_available) === Number(before.quantity_available) - 1, `Stock System qty ${before.quantity_available} -> ${after.quantity_available}`);

    const logs = await sn.query('sys_outbound_http_log', 'urlLIKEitems/consume^ORDERBYDESCsys_created_on', ['request_body', 'response_body', 'response_status'], false, 20);
    c.ok(logs.some(l => String(l.request_body).includes(ritm)), 'Outbound HTTP log holds the request and response');

    await returnToStock(sn, asset.sys_id, model.number);
    c.note(`Cleanup: ${asset.asset_tag} back in stock, Stock System qty back to ${before.quantity_available}`);
  });

  await suite.test('Hardware: line manager rejects', ['A-02'], async c => {
    const model = [...models.values()][0];
    const {ritmId, requestId, ritm} = await order(sn, U.requester, model, 'Spare device');
    c.ok(ritm, `Requested item ${ritm}`);
    const reason = `No budget this quarter ${stamp()}`;
    c.ok((await decide(sn, ritmId, U.manager, 'rejected', reason)).ok, 'Line manager rejects with a reason');
    await waitFor('item closed', async () => (await ritmState(sn, ritmId)) === RITM_STATE.CLOSED_INCOMPLETE);
    c.ok(true, 'Request closes');
    await waitEmail(sn, [requestId, ritmId], new RegExp(reason), 'rejection email with reason');
    c.ok(true, 'Requester is emailed the reason');
    c.ok(await waitFor('parent request closed', async () => (await sn.get('sc_request', requestId, ['active']))?.active === 'false'), 'Parent request (REQ) closes');
  });

  await suite.test('Hardware: second device, IT manager, then cancel releases', ['A-03', 'A-11', 'A-14'], async c => {
    const model = [...models.values()].find(m => m.type === SECOND_DEVICE_TYPE && m.number !== OUT_OF_STOCK_MODEL)!;
    c.ok((await typesInUse(sn, U.laptopOwner)).has(SECOND_DEVICE_TYPE), `${U.laptopOwner} already has a ${SECOND_DEVICE_TYPE}`);

    const bare = await order(sn, U.laptopOwner, model, '');
    await waitFor('closed without justification', async () => (await ritmState(sn, bare.ritmId)) === RITM_STATE.CLOSED_INCOMPLETE, 60_000);
    c.ok(true, `Second device without justification is closed (${bare.ritm})`);

    const {ritmId, ritm} = await order(sn, U.laptopOwner, model, 'Second laptop for the lab');
    c.ok((await decide(sn, ritmId, U.manager, 'approved')).ok, `Line manager approves ${ritm}`);
    c.ok((await decide(sn, ritmId, U.itManager, 'approved')).ok, 'IT manager approval is required and given');
    const asset = await reservedAsset(sn, ritmId);
    c.ok(true, `Device ${asset.asset_tag} reserved`);
    await openTask(sn, ritmId, 'IT Fulfilment');

    c.ok((await sn.patch(RITM, ritmId, {state: RITM_STATE.CLOSED_INCOMPLETE})).ok, 'Request is cancelled');
    const released = await waitFor('released', async () => {
      const a = await sn.get(ASSET, asset.sys_id, ['substatus', 'request_line']);
      return a?.substatus === 'available' && !a.request_line ? a : null;
    });
    c.ok(released, 'Reservation released back to stock');
    const flows = await sn.query('sys_flow_context', `source_record=${ritmId}^stateINQUEUED,IN_PROGRESS,WAITING`, ['sys_id']);
    c.ok(!flows.length, 'Flow stopped');
    const tasks = await sn.query('sc_task', `request_item=${ritmId}^active=true`, ['sys_id']);
    c.ok(!tasks.length, 'Open tasks closed');
  });

  await suite.test('Hardware: out of stock, Procurement, resume, failed stock call', ['A-13', 'A-15', 'A-22'], async c => {
    const model = models.get(OUT_OF_STOCK_MODEL);
    c.ok(model, `Model ${OUT_OF_STOCK_MODEL} exists`);
    c.ok(!(await availableAssets(sn, model!)).length, 'No device available for it');
    const {ritmId, requestId, ritm} = await order(sn, U.requester, model!, 'Replacement laptop');
    await approveAll(sn, c, ritmId);

    const procurement = await openTask(sn, ritmId, 'Procurement');
    c.ok(true, `Procurement task ${procurement.number}`);
    await waitFor('on hold', async () => (await ritmState(sn, ritmId)) === RITM_STATE.PENDING);
    c.ok(true, `${ritm} is on hold`);
    await waitEmail(sn, [requestId, ritmId], /hold/i, 'on-hold email');
    c.ok(true, 'Requester is told it is on hold');

    const template = (await sn.query(ASSET, `model=${model!.sysId}`, ['model_category'], false, 1))[0];
    const tagName = `STK-E2E-${stamp()}`;
    const added = await sn.insert(ASSET, {
      model: model!.sysId,
      model_category: template?.model_category ?? '',
      asset_tag: tagName,
      serial_number: `SN-${tagName}`,
      install_status: ASSET_IN_STOCK,
      substatus: 'available'
    });
    c.ok(added.ok, `New stock arrives (${tagName})`);
    c.ok((await sn.as(U.procurement, () => sn.patch('sc_task', procurement.sys_id, {state: TASK_CLOSED}))).ok, 'Procurement completes its task');

    const asset = await reservedAsset(sn, ritmId);
    c.ok(asset.asset_tag === tagName, 'Request resumes and reserves the new device');
    const task = await openTask(sn, ritmId, 'IT Fulfilment');
    c.ok((await sn.as(U.fulfilment, () => sn.patch('sc_task', task.sys_id, {state: TASK_CLOSED}))).ok, 'IT Fulfilment hands it over');

    const incident = await waitFor('follow-up incident', async () =>
      (await sn.query('incident', `short_descriptionLIKE${ritm}^assignment_group.name=IT Fulfilment`, ['number']))[0], 90_000);
    c.ok(true, `Stock System had 0, the call failed, and IT got ${incident.number}`);
    const notes = await journal(sn, ritmId, 'work_notes');
    c.ok(notes.some(n => /stock system/i.test(n.value)), 'Failure is written on the request, not silent');

    await sn.patch(ASSET, asset.sys_id, {install_status: ASSET_RETIRED, assigned_to: ''});
    c.note(`Cleanup: test device ${tagName} retired, so ${OUT_OF_STOCK_MODEL} stays out of stock`);
  });
}

export async function stockTests(suite: Suite, sn: ServiceNow): Promise<void> {
  const API = '/api/x_2324809_stock_0/stock/items';

  await suite.test('Stock System: scoped app and table', ['S-01'], async c => {
    const table = await sn.query('sys_db_object', `name=${STOCK}`, ['sys_scope.scope'], false, 1);
    c.ok(table[0]?.['sys_scope.scope'] === 'x_2324809_stock_0', 'Table lives in its own scope x_2324809_stock_0');
    const fields = (await sn.query('sys_dictionary', `name=${STOCK}`, ['element'])).map(f => f.element);
    for (const f of ['model_number', 'quantity_available', 'last_request', 'sys_updated_on']) c.ok(fields.includes(f), `Field ${f}`);
  });

  await suite.test('Stock System: responses and idempotency', ['S-02', 'S-03', 'A-21', 'A-23'], async c => {
    const unauth = await fetch(`${sn.base}${API}/consume`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Accept: 'application/json'},
      body: JSON.stringify({model_number: 'S27A750D', request_number: 'E2E-NOAUTH'})
    });
    c.ok(unauth.status === 401, `No credentials -> ${unauth.status}`);

    // Release 1.1: the outbound call uses OAuth 2.0 client credentials, not Basic auth.
    const rest = await sn.query('sys_rest_message', 'name=Stock System', ['authentication_type', 'oauth2_profile.grant_type'], false, 1);
    c.ok(rest[0]?.authentication_type === 'oauth2', 'Outbound REST message uses OAuth 2.0');
    c.ok(rest[0]?.['oauth2_profile.grant_type'] === 'client_credentials', 'OAuth profile uses client credentials');

    const missing = await sn.api('POST', `${API}/consume`, {model_number: 'S27A750D'});
    c.ok(missing.status === 400, `Missing request number -> ${missing.status}`);
    const unknown = await sn.api('POST', `${API}/consume`, {model_number: 'NOPE-123', request_number: 'E2E-UNKNOWN'});
    c.ok(unknown.status === 404, `Unknown model -> ${unknown.status}`);
    const empty = await sn.api('POST', `${API}/consume`, {model_number: OUT_OF_STOCK_MODEL, request_number: `E2E-EMPTY-${stamp()}`});
    const emptyAfter = await stockQty(sn, OUT_OF_STOCK_MODEL);
    c.ok(empty.status === 409 && Number(emptyAfter.quantity_available) === 0, `Not enough stock -> ${empty.status}, quantity stays 0`);

    const target = await stockQty(sn, 'S27A750D');
    const start = Number(target.quantity_available);
    const ref = `E2E-${stamp()}`;
    try {
      const first = await sn.api('POST', `${API}/consume`, {model_number: 'S27A750D', request_number: ref});
      c.ok(first.status === 200 && first.json.result.duplicate === false, `First call -> 200, quantity ${first.json.result?.quantity_on_hand}`);
      const again = await sn.api('POST', `${API}/consume`, {model_number: 'S27A750D', request_number: ref});
      const now = Number((await stockQty(sn, 'S27A750D')).quantity_available);
      c.ok(again.status === 200 && again.json.result.duplicate === true && now === start - 1, 'Same request again -> duplicate, stock not reduced twice');
      const read = await sn.api('GET', `${API}?model_number=S27A750D`);
      c.ok(read.status === 200, 'GET stock by model -> 200');
    } finally {
      await sn.patch(STOCK, target.sys_id, {quantity_available: String(start), last_request: target.last_request});
      c.note(`Stock for S27A750D restored to ${start} (log row ${ref} kept)`);
    }
  });
}
