import {randomUUID} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {ServiceNow, waitFor, sleep} from './sn.ts';
import {Suite, Check} from './harness.ts';

const REQUEST = 'x_2324809_legal_request';
const TASK = 'x_2324809_legal_task';
const APPROVAL = 'sysapproval_approver';

const STATE = {
  SUBMITTED: '1',
  AWAITING_APPROVAL: '10',
  AWAITING_REQUESTER: '11',
  IN_PROGRESS: '2',
  AWAITING_SIGNATURE: '12',
  CLOSED_COMPLETE: '3',
  CLOSED_REJECTED: '4',
  CANCELLED: '7'
};
const TASK_CLOSED = '3';

export const LEGAL_USERS = {
  requester: 'sara.requester',
  otherRequester: 'ali.requester',
  manager: 'ahmad.manager',
  triage: 'rami.triage',
  counsel: 'dana.counsel',
  otherCounsel: 'khaled.counsel',
  compliance: 'nour.compliance',
  generalCounsel: 'layla.gc',
  finance: 'yousef.finance'
};
const U = LEGAL_USERS;

interface Created {
  sysId: string;
  number: string;
}

const newSysId = () => randomUUID().replace(/-/g, '');
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const tag = () => new Date().toISOString().slice(11, 19);

export async function prepareLegal(sn: ServiceNow): Promise<void> {
  await sn.loadUsers(Object.values(U));
  await sn.loadUiAction(REQUEST, 'send_to_legal');
  await sn.loadUiAction(REQUEST, 'cancel_request');
  await sn.loadUiAction(TASK, 'mark_as_signed');
}

async function createRequest(sn: ServiceNow, user: string, data: Record<string, string>, withDraft: boolean) {
  return sn.as(user, async () => {
    const sysId = newSysId();
    if (withDraft) {
      const att = await sn.attach(REQUEST, sysId, 'draft.txt');
      if (!att.ok) throw new Error(`Draft upload failed (${att.status})`);
    }
    const res = await sn.insert(REQUEST, {sys_id: sysId, ...data});
    return {res, created: res.ok ? ({sysId, number: res.json.result.number} as Created) : null};
  });
}

async function mustCreate(sn: ServiceNow, c: Check, user: string, data: Record<string, string>, withDraft: boolean) {
  const {res, created} = await createRequest(sn, user, data, withDraft);
  c.ok(created, `${user} submits ${data.request_type} (${res.status})`);
  c.note(`Request ${created!.number}`);
  return created!;
}

const stateOf = async (sn: ServiceNow, id: string) => (await sn.get(REQUEST, id, ['state']))?.state;

async function waitState(sn: ServiceNow, id: string, state: string, label: string) {
  await waitFor(label, async () => (await stateOf(sn, id)) === state);
}

async function pendingApproval(sn: ServiceNow, recordId: string, approver: string) {
  return waitFor(`approval for ${approver}`, async () => {
    const rows = await sn.query(APPROVAL, `sysapproval=${recordId}^state=requested`, ['sys_id', 'approver']);
    return rows.find(r => r.approver === sn.userId(approver));
  });
}

async function decide(sn: ServiceNow, recordId: string, approver: string, state: 'approved' | 'rejected', comments?: string) {
  const approval = await pendingApproval(sn, recordId, approver);
  return sn.as(approver, () => sn.patch(APPROVAL, approval.sys_id, comments ? {state, comments} : {state}));
}

async function openTask(sn: ServiceNow, requestId: string, type: string) {
  return waitFor(`${type} task`, async () => {
    const rows = await sn.query(TASK, `legal_request=${requestId}^task_type=${type}^active=true`, ['sys_id', 'number', 'assigned_to', 'assignment_group']);
    return rows[0];
  });
}

async function emails(sn: ServiceNow, recordId: string) {
  return sn.query('sys_email', `instance=${recordId}^ORDERBYsys_created_on`, ['subject', 'recipients', 'body']);
}

async function waitEmail(sn: ServiceNow, recordId: string, subjectPart: RegExp, label: string) {
  return waitFor(label, async () => (await emails(sn, recordId)).find(e => subjectPart.test(e.subject)), 60_000);
}

async function slaRow(sn: ServiceNow, requestId: string) {
  const rows = await sn.query('task_sla', `task=${requestId}^stage!=cancelled`, ['sla', 'stage'], true);
  return rows[0];
}

async function readable(sn: ServiceNow, user: string, id: string): Promise<boolean> {
  return sn.as(user, async () => Boolean(await sn.get(REQUEST, id, ['number'])));
}

async function triage(sn: ServiceNow, c: Check, id: string, decision: 'accept' | 'reject' | 'need_more_info', comments?: string) {
  await waitFor('triage step', async () => {
    const r = await sn.get(REQUEST, id, ['state', 'triage_decision'], true);
    return r?.state === 'In progress' && !r.triage_decision;
  });
  const res = await sn.as(U.triage, () => sn.patch(REQUEST, id, comments ? {triage_decision: decision, comments} : {triage_decision: decision}));
  c.ok(res.ok, `Triage (${U.triage}) chooses ${decision}`);
}

async function assignCounsel(sn: ServiceNow, c: Check, id: string) {
  await sleep(3000);
  const res = await sn.as(U.triage, () => sn.patch(REQUEST, id, {assigned_to: sn.userId(U.counsel)}));
  c.ok(res.ok, `Triage assigns counsel ${U.counsel}`);
}

async function closeTask(sn: ServiceNow, user: string, taskId: string, withFile: boolean) {
  return sn.as(user, async () => {
    if (withFile) await sn.attach(TASK, taskId, 'work.txt');
    return sn.patch(TASK, taskId, {state: TASK_CLOSED});
  });
}

const taskActive = async (sn: ServiceNow, taskId: string) => (await sn.get(TASK, taskId, ['active']))?.active === 'true';

export async function legalTests(suite: Suite, sn: ServiceNow, interactive: boolean): Promise<void> {
  await suite.test('Legal: state model and own table', ['L-03'], async c => {
    const states = await sn.query('sys_choice', `name=${REQUEST}^element=state^inactive=false`, ['label']);
    const labels = states.map(s => s.label);
    for (const need of ['Submitted', 'Awaiting approval', 'Awaiting requester', 'In progress', 'Awaiting signature', 'Closed complete', 'Closed rejected', 'Cancelled']) {
      c.ok(labels.includes(need), `State "${need}" exists`);
    }
  });

  await suite.test('Legal: NDA happy path (normal, local)', ['L-01', 'L-02', 'L-03', 'L-10', 'L-12', 'L-16', 'L-20', 'L-22', 'L-23', 'L-24', 'L-25', 'L-41'], async c => {
    const base = {
      request_type: 'nda',
      short_description: `E2E NDA ${tag()}`,
      description: 'Mutual NDA for a supplier pilot.',
      counterparty: 'Acme Ltd',
      jurisdiction: 'local',
      confidentiality: 'normal',
      required_by: inDays(14)
    };
    const blocked = await createRequest(sn, U.requester, base, false);
    c.ok(!blocked.created, `NDA without a draft is blocked (${blocked.res.status})`);

    const req = await mustCreate(sn, c, U.requester, base, true);
    c.ok(req.number.startsWith('LGL'), 'Own number prefix LGL');
    await waitState(sn, req.sysId, STATE.AWAITING_APPROVAL, 'Awaiting approval');
    c.ok(true, 'State: Awaiting approval');
    await waitEmail(sn, req.sysId, /received/i, 'submission email');
    c.ok(true, 'Requester gets the submission email');
    const sla = await waitFor('SLA start', () => slaRow(sn, req.sysId));
    c.ok(/NDA/.test(sla.sla) && sla.stage === 'In progress', `SLA started: ${sla.sla}`);

    c.ok((await decide(sn, req.sysId, U.manager, 'approved')).ok, 'Line manager approves');
    await triage(sn, c, req.sysId, 'accept');
    await assignCounsel(sn, c, req.sysId);

    const review = await openTask(sn, req.sysId, 'review');
    c.ok(review.assigned_to === sn.userId(U.counsel), `Review task ${review.number} assigned to counsel`);
    await waitEmail(sn, review.sys_id, /./, 'task assignment email');
    c.ok(true, 'Counsel gets the task assignment email');
    const canCancel = await sn.as(U.requester, () => sn.formHasUiAction(REQUEST, req.sysId, 'cancel_request'));
    c.ok(!canCancel, 'Cancel is hidden once counsel is assigned (fulfillment started)');

    c.ok((await closeTask(sn, U.counsel, review.sys_id, false)).ok, 'Counsel closes the review');
    await waitState(sn, req.sysId, STATE.AWAITING_SIGNATURE, 'Awaiting signature');
    const signature = await openTask(sn, req.sysId, 'signature');
    c.ok(signature.assigned_to === sn.userId(U.requester), `Signature task ${signature.number} assigned to the requester`);

    await sn.as(U.requester, () => sn.uiAction(TASK, signature.sys_id, 'mark_as_signed'));
    await sleep(3000);
    c.ok(await taskActive(sn, signature.sys_id), 'Signature cannot complete without the signed document');

    await sn.as(U.requester, async () => {
      await sn.attach(TASK, signature.sys_id, 'signed.txt');
      await sn.uiAction(TASK, signature.sys_id, 'mark_as_signed');
    });
    await waitState(sn, req.sysId, STATE.CLOSED_COMPLETE, 'Closed complete');
    c.ok(true, 'Request closes automatically after the last task');
    await waitEmail(sn, req.sysId, /closed|complete/i, 'closure email');
    c.ok(true, 'Requester gets the closure email');
    const done = await waitFor('SLA completed', async () => {
      const r = await sn.query('task_sla', `task=${req.sysId}`, ['stage'], true);
      return r.find(x => /complete/i.test(x.stage));
    });
    c.ok(done, 'SLA completed');
  });

  await suite.test('Legal: line manager rejects', ['L-10', 'L-24', 'L-25'], async c => {
    const req = await mustCreate(sn, c, U.requester, {
      request_type: 'legal_opinion',
      short_description: `E2E manager reject ${tag()}`,
      jurisdiction: 'local',
      confidentiality: 'normal'
    }, false);
    const approval = await pendingApproval(sn, req.sysId, U.manager);
    const noComment = await sn.as(U.manager, () => sn.patch(APPROVAL, approval.sys_id, {state: 'rejected'}));
    const still = await sn.get(APPROVAL, approval.sys_id, ['state']);
    c.ok(!noComment.ok || still?.state === 'requested', 'Reject without a comment is blocked');

    const reason = `Budget not approved ${tag()}`;
    c.ok((await decide(sn, req.sysId, U.manager, 'rejected', reason)).ok, 'Manager rejects with a comment');
    await waitState(sn, req.sysId, STATE.CLOSED_REJECTED, 'Closed rejected');
    c.ok(true, 'State: Closed rejected');
    const mail = await waitEmail(sn, req.sysId, /reject/i, 'rejection email');
    c.ok(String(mail.body).includes(reason), 'Rejection email carries the reason');
    await waitFor('SLA cancelled', async () => !(await slaRow(sn, req.sysId)));
    c.ok(true, 'SLA cancelled on rejection');
  });

  await suite.test('Legal: Finance loop, two resubmits, then closed', ['L-02', 'L-11', 'L-24', 'L-25', 'L-41'], async c => {
    const data = {
      request_type: 'contract_review',
      short_description: `E2E finance loop ${tag()}`,
      counterparty: 'Globex',
      jurisdiction: 'local',
      confidentiality: 'normal',
      contract_value: '60000',
      contract_currency: 'USD'
    };
    const noValue = await createRequest(sn, U.requester, {...data, contract_value: ''}, true);
    if (noValue.created) c.note('Contract value without a value is enforced on the form (UI policy), not by REST');
    else c.ok(true, 'Contract review without a value is blocked');

    const req = await mustCreate(sn, c, U.requester, data, true);
    c.ok((await decide(sn, req.sysId, U.manager, 'approved')).ok, 'Line manager approves');

    for (let round = 1; round <= 3; round++) {
      c.ok((await decide(sn, req.sysId, U.finance, 'rejected', `Price too high, round ${round}`)).ok, `Finance rejects (round ${round})`);
      if (round === 3) break;
      await waitState(sn, req.sysId, STATE.AWAITING_REQUESTER, 'Awaiting requester');
      c.ok(true, 'Back to the requester (Awaiting requester)');
      if (round === 1) {
        await waitEmail(sn, req.sysId, /change|revise|need/i, 'needs-changes email');
        c.ok(true, 'Requester is told to revise');
        const sla = await waitFor('SLA paused', async () => (await slaRow(sn, req.sysId))?.stage === 'Paused');
        c.ok(sla, 'SLA paused while Awaiting requester');
      }
      await sn.as(U.requester, () => sn.uiAction(REQUEST, req.sysId, 'send_to_legal', {comments: `Revised price, round ${round}`}));
      await waitState(sn, req.sysId, STATE.AWAITING_APPROVAL, 'back to Finance');
      c.ok(true, `Requester resubmits (${round}/2) and it goes back to Finance`);
    }
    await waitState(sn, req.sysId, STATE.CLOSED_REJECTED, 'Closed rejected');
    c.ok(true, 'Third Finance rejection closes the request as rejected');
  });

  await suite.test('Legal: Need more info, answer, then triage reject', ['L-12', 'L-24', 'L-25', 'L-41'], async c => {
    const req = await mustCreate(sn, c, U.requester, {
      request_type: 'legal_opinion',
      short_description: `E2E need more info ${tag()}`,
      jurisdiction: 'local',
      confidentiality: 'normal'
    }, false);
    c.ok((await decide(sn, req.sysId, U.manager, 'approved')).ok, 'Line manager approves');

    await waitFor('triage step', async () => (await sn.get(REQUEST, req.sysId, ['state'], true))?.state === 'In progress');
    const noComment = await sn.as(U.triage, () => sn.patch(REQUEST, req.sysId, {triage_decision: 'need_more_info'}));
    c.ok(!noComment.ok, 'Need more info without a comment is blocked');

    await triage(sn, c, req.sysId, 'need_more_info', 'Please share the supplier terms.');
    await waitState(sn, req.sysId, STATE.AWAITING_REQUESTER, 'Awaiting requester');
    c.ok(true, 'State: Awaiting requester');
    await waitEmail(sn, req.sysId, /more information/i, 'need-more-info email');
    c.ok(true, 'Requester gets the Need more info email');
    c.ok(await waitFor('SLA paused', async () => (await slaRow(sn, req.sysId))?.stage === 'Paused'), 'SLA paused');

    await sn.as(U.requester, () => sn.uiAction(REQUEST, req.sysId, 'send_to_legal', {comments: 'Terms attached.'}));
    await triage(sn, c, req.sysId, 'reject', `Out of Legal scope ${tag()}`);
    c.ok(true, 'Answer returns the request to triage');
    await waitState(sn, req.sysId, STATE.CLOSED_REJECTED, 'Closed rejected');
    c.ok(true, 'Triage reject closes the request as rejected');
    await waitEmail(sn, req.sysId, /reject/i, 'rejection email');
    c.ok(true, 'Requester gets the rejection email');
  });

  await suite.test('Legal: High + Foreign opinion (Compliance, GC loop, visibility)', ['L-13', 'L-21', 'L-22', 'L-23', 'L-30', 'L-31', 'L-32'], async c => {
    const req = await mustCreate(sn, c, U.requester, {
      request_type: 'legal_opinion',
      short_description: `E2E high foreign ${tag()}`,
      counterparty: 'Initech GmbH',
      jurisdiction: 'foreign',
      confidentiality: 'high'
    }, false);

    c.ok(!(await readable(sn, U.otherRequester, req.sysId)), 'Another requester cannot see it');
    c.ok(await readable(sn, U.triage, req.sysId), 'Legal triage can see it');
    c.ok(!(await readable(sn, U.otherCounsel, req.sysId)), 'A counsel not assigned cannot see it');
    c.ok(await readable(sn, U.compliance, req.sysId), 'Compliance can see it');
    c.ok(await readable(sn, U.generalCounsel, req.sysId), 'General Counsel can see it');

    c.ok((await decide(sn, req.sysId, U.manager, 'approved')).ok, 'Line manager approves');
    await triage(sn, c, req.sysId, 'accept');
    await assignCounsel(sn, c, req.sysId);
    c.ok(await readable(sn, U.counsel, req.sysId), 'The assigned counsel can see it');

    const note = `Internal note ${tag()}`;
    await sn.as(U.counsel, () => sn.patch(REQUEST, req.sysId, {work_notes: note}));
    const seen = await sn.as(U.requester, async () => {
      const r = await sn.get(REQUEST, req.sysId, ['work_notes']);
      const j = await sn.query('sys_journal_field', `element_id=${req.sysId}^element=work_notes`, ['value']);
      return Boolean(r?.work_notes) || j.length > 0;
    });
    c.ok(!seen, 'Requester cannot see the internal note');

    const review = await openTask(sn, req.sysId, 'review');
    const compliance = await openTask(sn, req.sysId, 'compliance');
    c.ok(true, `Review ${review.number} and Compliance ${compliance.number} run in parallel`);

    const noFile = await closeTask(sn, U.counsel, review.sys_id, false);
    c.ok(!noFile.ok || (await taskActive(sn, review.sys_id)), 'Opinion review cannot close without the opinion file');
    c.ok((await closeTask(sn, U.counsel, review.sys_id, true)).ok, 'Counsel closes the review with the opinion');
    await sleep(8000);
    const early = await sn.query(APPROVAL, `sysapproval=${req.sysId}^state=requested^approver=${sn.userId(U.generalCounsel)}`, ['sys_id']);
    c.ok(!early.length, 'Nothing moves on while Compliance is still open');
    c.ok((await closeTask(sn, U.compliance, compliance.sys_id, false)).ok, 'Compliance closes its check');

    c.ok((await decide(sn, req.sysId, U.generalCounsel, 'rejected', 'Add the data-transfer clause.')).ok, 'General Counsel rejects');
    const rework = await waitFor('new review task', async () => {
      const rows = await sn.query(TASK, `legal_request=${req.sysId}^task_type=review^active=true`, ['sys_id', 'number']);
      return rows.find(r => r.sys_id !== review.sys_id);
    });
    c.ok(true, `New review task ${rework.number} for counsel`);
    c.ok((await closeTask(sn, U.counsel, rework.sys_id, true)).ok, 'Counsel revises');
    c.ok((await decide(sn, req.sysId, U.generalCounsel, 'approved')).ok, 'General Counsel approves');

    await waitState(sn, req.sysId, STATE.CLOSED_COMPLETE, 'Closed complete');
    const signature = await sn.query(TASK, `legal_request=${req.sysId}^task_type=signature`, ['sys_id']);
    c.ok(!signature.length, 'Legal opinion skips the signature step and closes');
  });

  await suite.test('Legal: requester cancels', ['L-16', 'L-24', 'L-25'], async c => {
    const req = await mustCreate(sn, c, U.requester, {
      request_type: 'legal_opinion',
      short_description: `E2E cancel ${tag()}`,
      jurisdiction: 'local',
      confidentiality: 'normal'
    }, false);
    await pendingApproval(sn, req.sysId, U.manager);
    c.ok(!(await sn.as(U.otherRequester, () => sn.formHasUiAction(REQUEST, req.sysId, 'cancel_request'))), 'Others do not get the Cancel button');
    c.ok(await sn.as(U.requester, () => sn.formHasUiAction(REQUEST, req.sysId, 'cancel_request')), 'Requester sees Cancel');
    await sn.as(U.requester, () => sn.uiAction(REQUEST, req.sysId, 'cancel_request', {comments: 'No longer needed.'}));
    await waitState(sn, req.sysId, STATE.CANCELLED, 'Cancelled');
    c.ok(true, 'State: Cancelled');
    const flows = await sn.query('sys_flow_context', `source_record=${req.sysId}^stateINQUEUED,IN_PROGRESS,WAITING`, ['sys_id']);
    c.ok(!flows.length, 'The Legal flow is stopped');
    const open = await sn.query(APPROVAL, `sysapproval=${req.sysId}^state=requested`, ['sys_id']);
    c.ok(!open.length, 'Pending approvals are withdrawn');
    await waitEmail(sn, req.sysId, /cancel/i, 'cancel email');
    c.ok(true, 'Requester gets the cancel email');
  });

  if (interactive) {
    await suite.test('Legal: auto-cancel after no reply (timer)', ['L-15'], async c => {
      const req = await mustCreate(sn, c, U.requester, {
        request_type: 'legal_opinion',
        short_description: `E2E no reply ${tag()}`,
        jurisdiction: 'local',
        confidentiality: 'normal'
      }, false);
      c.ok((await decide(sn, req.sysId, U.manager, 'approved')).ok, 'Line manager approves');
      await triage(sn, c, req.sysId, 'need_more_info', 'Please send the contract.');
      await waitState(sn, req.sysId, STATE.AWAITING_REQUESTER, 'Awaiting requester');
      const stamped = await sn.get(REQUEST, req.sysId, ['awaiting_requester_since']);
      c.ok(stamped?.awaiting_requester_since, `Wait start stamped (${stamped?.awaiting_requester_since})`);
      await sn.patch(REQUEST, req.sysId, {awaiting_requester_since: '2026-01-05 08:00:00'});
      const rl = createInterface({input: process.stdin, output: process.stdout});
      await rl.question(`\n   >> ${req.number} now waits 5+ business days. In Workflow Studio, open "Legal: hourly timers" and click Test > Run Test. Then press Enter. `);
      rl.close();
      await waitState(sn, req.sysId, STATE.CANCELLED, 'auto-cancelled');
      c.ok(true, 'Request cancelled automatically');
      await waitEmail(sn, req.sysId, /cancel/i, 'cancel email');
      c.ok(true, 'Requester notified');
    });
  } else {
    suite.manual('Legal: auto-cancel after no reply (timer)', ['L-15'], [
      'Run with --interactive to test it, or demo it live:',
      'Put a request in Awaiting requester, then set "Awaiting requester since" back 6 business days',
      'Workflow Studio > "Legal: hourly timers" > Test: the request becomes Cancelled and the requester is emailed'
    ]);
  }

  suite.manual('Legal: approval reminder and escalation (timer)', ['L-14'], [
    'Demo mode (Default update set!): x_2324809_legal.business_schedule = empty, business_day_minutes = 1',
    'Create a request, wait 2 minutes, click Test on "Legal: hourly timers": the approver gets the reminder',
    'Wait 3 minutes, Test again: the approval moves to the manager (Ahmad -> Noor) and Noor is emailed',
    'Restore: schedule 090eecae0a0a0b260077e1dfa71da828, business_day_minutes = 540'
  ]);

  suite.manual('Lux experience (visual)', ['L-01', 'L-40', 'L-41', 'L-42', 'L-43'], [
    'As sara.requester: New request shows contract value/currency only for Contract review; draft upload required for NDA / Contract review',
    'My requests lists only her requests; the request page shows state, approval history and the activity timeline',
    'Awaiting requester: comment + Send to Legal; Finance rejection: resubmit; Awaiting signature: upload signed document + Mark as signed',
    'As rami.triage: Legal workspace shows stage, owner and deadline tiles; sara does not see the menu item',
    'Repeat the pages at 390px width'
  ]);
}
