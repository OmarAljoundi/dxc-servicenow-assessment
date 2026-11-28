import {aiuxFetch} from '@servicenow/aiux/aiux-components-core';
import {REQUEST_TABLE, SLA_TABLE, WORKSPACE_STAGES, AT_RISK_PERCENTAGE} from '../../utils/legal-request.js';

export const PAGE_SIZE = 20;
export const UNASSIGNED = 'unassigned';

export const HEALTH = {
  ON_TRACK: 'on_track',
  AT_RISK: 'at_risk',
  LATE: 'late',
  PAUSED: 'paused',
  NONE: 'none'
};

export const HEALTH_ORDER = [HEALTH.LATE, HEALTH.AT_RISK, HEALTH.ON_TRACK, HEALTH.PAUSED];

const BASE_QUERY = 'active=true';
const SLA_SCOPE = 'stage!=cancelled';
const HEALTH_SLA_QUERY = {
  [HEALTH.LATE]: `${SLA_SCOPE}^has_breached=true`,
  [HEALTH.PAUSED]: `${SLA_SCOPE}^has_breached=false^stage=paused`,
  [HEALTH.AT_RISK]: `${SLA_SCOPE}^has_breached=false^stage!=paused^business_percentage>=${AT_RISK_PERCENTAGE}`,
  [HEALTH.ON_TRACK]: `${SLA_SCOPE}^has_breached=false^stage!=paused^business_percentage<${AT_RISK_PERCENTAGE}`
};

const healthQuery = health => `RLQUERY${SLA_TABLE}.task,>=1^${HEALTH_SLA_QUERY[health]}^ENDRLQUERY`;

function buildQuery({stage, owner, health} = {}) {
  const parts = [BASE_QUERY];
  if (stage) parts.push(`state=${stage}`);
  if (owner === UNASSIGNED) parts.push('assigned_toISEMPTY');
  else if (owner) parts.push(`assigned_to=${owner}`);
  if (health && HEALTH_SLA_QUERY[health]) parts.push(healthQuery(health));
  return parts.join('^');
}

async function getJson(path, params) {
  const response = await aiuxFetch(`${path}?${new URLSearchParams(params)}`, {
    headers: {Accept: 'application/json'}
  });
  if (!response.ok) return {result: null, total: 0};
  const json = await response.json();
  return {result: json?.result ?? null, total: Number(response.headers.get('X-Total-Count')) || 0};
}

const OWNER_SCAN_LIMIT = 1000;

async function countWhere(query) {
  const {total} = await getJson(`/api/now/table/${REQUEST_TABLE}`, {
    sysparm_query: query,
    sysparm_fields: 'sys_id',
    sysparm_limit: '1'
  });
  return total;
}

async function ownersFromAggregate() {
  const {result} = await getJson(`/api/now/stats/${REQUEST_TABLE}`, {
    sysparm_query: `${BASE_QUERY}^assigned_toISNOTEMPTY`,
    sysparm_count: 'true',
    sysparm_group_by: 'assigned_to',
    sysparm_display_value: 'all'
  });
  if (!Array.isArray(result)) return null;
  return result.map(group => {
    const key = group.groupby_fields?.[0] || {};
    return {id: key.value || '', name: key.display_value || '', count: Number(group.stats?.count) || 0};
  });
}

async function ownersFromRows() {
  const {result} = await getJson(`/api/now/table/${REQUEST_TABLE}`, {
    sysparm_query: `${BASE_QUERY}^assigned_toISNOTEMPTY`,
    sysparm_fields: 'assigned_to',
    sysparm_display_value: 'all',
    sysparm_limit: String(OWNER_SCAN_LIMIT)
  });
  const owners = new Map();
  (Array.isArray(result) ? result : []).forEach(row => {
    const id = row.assigned_to?.value;
    if (!id) return;
    const owner = owners.get(id) || {id, name: row.assigned_to?.display_value || '', count: 0};
    owner.count += 1;
    owners.set(id, owner);
  });
  return [...owners.values()];
}

async function countOwners() {
  const grouped = await ownersFromAggregate().catch(() => null);
  return grouped ?? ownersFromRows();
}

function settled(result, fallback) {
  return result.status === 'fulfilled' ? result.value : fallback;
}

export async function fetchCounts() {
  const [owners, unassigned, ...rest] = await Promise.allSettled([
    countOwners(),
    countWhere(buildQuery({owner: UNASSIGNED})),
    ...WORKSPACE_STAGES.map(value => countWhere(buildQuery({stage: value}))),
    ...HEALTH_ORDER.map(value => countWhere(buildQuery({health: value})))
  ]);
  const stageResults = rest.slice(0, WORKSPACE_STAGES.length);
  const healthResults = rest.slice(WORKSPACE_STAGES.length);
  const collator = new Intl.Collator(undefined, {sensitivity: 'base'});
  return {
    stages: WORKSPACE_STAGES.map((value, index) => ({value, count: settled(stageResults[index], 0)})),
    owners: [
      {id: UNASSIGNED, name: '', count: settled(unassigned, 0)},
      ...settled(owners, [])
        .filter(owner => owner.id)
        .sort((a, b) => b.count - a.count || collator.compare(a.name, b.name))
    ],
    health: HEALTH_ORDER.map((value, index) => ({value, count: settled(healthResults[index], 0)}))
  };
}

function healthOf(sla) {
  if (!sla) return HEALTH.NONE;
  if (sla.has_breached?.value === 'true' || sla.stage?.value === 'breached') return HEALTH.LATE;
  if (sla.stage?.value === 'paused') return HEALTH.PAUSED;
  const percentage = Number.parseFloat(sla.business_percentage?.value);
  return percentage >= AT_RISK_PERCENTAGE ? HEALTH.AT_RISK : HEALTH.ON_TRACK;
}

function toRequest(row, sla) {
  return {
    sysId: row.sys_id?.value || '',
    number: row.number?.display_value || '',
    shortDescription: row.short_description?.display_value || '',
    type: row.request_type?.display_value || '',
    stage: row.state?.display_value || '',
    owner: row.assigned_to?.display_value || '',
    due: sla?.planned_end_time?.display_value || '',
    health: healthOf(sla)
  };
}

async function fetchSlas(sysIds) {
  if (!sysIds.length) return new Map();
  const {result} = await getJson(`/api/now/table/${SLA_TABLE}`, {
    sysparm_query: `taskIN${sysIds.join(',')}^${SLA_SCOPE}`,
    sysparm_fields: 'task,stage,has_breached,business_percentage,planned_end_time',
    sysparm_display_value: 'all',
    sysparm_limit: String(sysIds.length * 3)
  });
  return new Map((Array.isArray(result) ? result : []).map(sla => [sla.task?.value, sla]));
}

export async function fetchRequestPage(filters = {}, page = 1) {
  const {result, total} = await getJson(`/api/now/table/${REQUEST_TABLE}`, {
    sysparm_query: `${buildQuery(filters)}^ORDERBYDESCsys_updated_on`,
    sysparm_fields: 'sys_id,number,short_description,request_type,state,assigned_to',
    sysparm_display_value: 'all',
    sysparm_limit: String(PAGE_SIZE),
    sysparm_offset: String((page - 1) * PAGE_SIZE)
  });
  const rows = Array.isArray(result) ? result : [];
  const slas = await fetchSlas(rows.map(row => row.sys_id?.value).filter(Boolean)).catch(() => new Map());
  return {
    requests: rows.map(row => toRequest(row, slas.get(row.sys_id?.value))),
    total,
    page
  };
}
