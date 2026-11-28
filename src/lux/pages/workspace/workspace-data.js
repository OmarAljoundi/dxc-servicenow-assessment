import {aiuxFetch} from '@servicenow/aiux/aiux-components-core';
import {REQUEST_TABLE, SLA_TABLE, AT_RISK_PERCENTAGE} from '../../utils/legal-request.js';

const REQUEST_LIMIT = 500;
const SLA_LIMIT = 1000;

export const HEALTH = {
  ON_TRACK: 'on_track',
  AT_RISK: 'at_risk',
  LATE: 'late',
  PAUSED: 'paused',
  NONE: 'none'
};

async function fetchRows(table, params) {
  const response = await aiuxFetch(`/api/now/table/${table}?${new URLSearchParams(params)}`, {
    headers: {Accept: 'application/json'}
  });
  if (!response.ok) return [];
  const json = await response.json();
  return Array.isArray(json?.result) ? json.result : [];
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
    stageValue: row.state?.value || '',
    stage: row.state?.display_value || '',
    ownerId: row.assigned_to?.value || '',
    owner: row.assigned_to?.display_value || '',
    due: sla?.planned_end_time?.display_value || '',
    health: healthOf(sla)
  };
}

export async function fetchWorkspace() {
  const [requestsResult, slasResult] = await Promise.allSettled([
    fetchRows(REQUEST_TABLE, {
      sysparm_query: 'active=true^ORDERBYDESCsys_updated_on',
      sysparm_fields: 'sys_id,number,short_description,request_type,state,assigned_to',
      sysparm_display_value: 'all',
      sysparm_limit: String(REQUEST_LIMIT)
    }),
    fetchRows(SLA_TABLE, {
      sysparm_query: `task.sys_class_name=${REQUEST_TABLE}^task.active=true^stage!=cancelled`,
      sysparm_fields: 'task,stage,has_breached,business_percentage,planned_end_time',
      sysparm_display_value: 'all',
      sysparm_limit: String(SLA_LIMIT)
    })
  ]);
  const rows = requestsResult.status === 'fulfilled' ? requestsResult.value : [];
  const slas = slasResult.status === 'fulfilled' ? slasResult.value : [];
  const slaByTask = new Map(slas.map(sla => [sla.task?.value, sla]));
  return rows.map(row => toRequest(row, slaByTask.get(row.sys_id?.value)));
}
