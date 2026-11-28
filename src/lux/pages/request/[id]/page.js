import {html, css, nothing} from 'lit';
import {customElement, state} from 'lit/decorators.js';
import {AIUXElement, aiuxFetch, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {RecordDataManager} from '@servicenow/aiux/aiux-components-record';
import {navigate} from '@servicenow/aiux/aiux-client';
import '@servicenow/aiux/aiux-components-attachment';
import {setDocumentTitle} from '../../../utils/document-title.js';
import {renderBreadcrumb} from '../../../utils/breadcrumb.js';
import {useDesktopFormLayout, showOnlyJournalComposeTabs} from '../../../utils/form-layout.js';
import {fetchMySignatureTask} from './components/signature-task.js';
import {
  REQUEST_TABLE,
  TASK_TABLE,
  VIEWS,
  REQUEST_STATE,
  REQUESTER_RECORD_APIS,
  SYS_ID_PATTERN
} from '../../../utils/legal-request.js';

const {title, global} = decorators;


async function fetchRequestSummary(sysId) {
  const params = new URLSearchParams({
    sysparm_fields: 'number,state,active',
    sysparm_display_value: 'all'
  });
  const response = await aiuxFetch(`/api/now/table/${REQUEST_TABLE}/${sysId}?${params}`, {
    headers: {Accept: 'application/json'}
  });
  if (!response.ok) return null;
  const json = await response.json();
  const result = json?.result;
  if (!result?.number?.value) return null;
  return {
    number: result.number.value,
    state: result.state?.display_value || '',
    stateValue: result.state?.value || '',
    active: result.active?.value === 'true'
  };
}

@customElement('x-2324809-legalux-request-page')
@title('Legal request')
@global(false)
export default class RequestPage extends AIUXElement {
  static styles = css`
    :host {
      display: block;
    }
    :host(:not([data-form-ready])) .record-area {
      visibility: hidden;
    }
    @media (forced-colors: active) {
      .aiux-alert {
        border: 1px solid CanvasText;
      }
    }
  `;

  static async loader(ctx) {
    const sysId = ctx.params?.id || '';
    const submitted = ctx.query?.submitted === '1';
    const sent = ctx.query?.sent === '1';
    const signed = ctx.query?.signed === '1';
    const cancelled = ctx.query?.cancelled === '1';
    const updated = ctx.query?.updated === '1';
    if (!SYS_ID_PATTERN.test(sysId)) {
      return {sysId, data: null, number: null, state: '', stateValue: '', active: false, task: null, submitted, sent, signed, cancelled, updated, basePath: ctx.basePath || ''};
    }
    const [recordResult, summaryResult] = await Promise.allSettled([
      RecordDataManager.fetchRecord(
        {table: REQUEST_TABLE, sysId, forcedViewName: VIEWS.DETAIL},
        REQUESTER_RECORD_APIS
      ),
      fetchRequestSummary(sysId)
    ]);
    const summary = summaryResult.status === 'fulfilled' ? summaryResult.value : null;
    const task =
      summary?.stateValue === REQUEST_STATE.AWAITING_SIGNATURE
        ? await fetchMySignatureTask(sysId).catch(() => null)
        : null;
    if (task) {
      task.data = await RecordDataManager.fetchRecord(
        {table: TASK_TABLE, sysId: task.sysId, forcedViewName: VIEWS.DETAIL},
        REQUESTER_RECORD_APIS
      ).catch(() => null);
    }
    return {
      sysId,
      data: recordResult.status === 'fulfilled' ? recordResult.value : null,
      number: summary?.number || null,
      state: summary?.state || '',
      stateValue: summary?.stateValue || '',
      active: summary?.active === true,
      task,
      submitted,
      sent,
      signed,
      cancelled,
      updated,
      basePath: ctx.basePath || '',
      headerConfig: {
        hideToolbar: true,
        title: summary?.number
          ? i18n.getMessage('Legal request {0}', [summary.number])
          : i18n.getMessage('Legal request')
      }
    };
  }

  // Buttons render client-only: client scripts change them after load.
  @state() _clientReady = false;

  firstUpdated() {
    this._clientReady = true;
    this._revealForm();
    setDocumentTitle(this._pageTitle());
  }

  async _revealForm() {
    try {
      await useDesktopFormLayout(this.renderRoot);
      await showOnlyJournalComposeTabs(this.renderRoot);
    } finally {
      this.toggleAttribute('data-form-ready', true);
    }
  }

  _pageTitle() {
    const {number} = this.loaderData || {};
    return number
      ? i18n.getMessage('Legal request {0}', [number])
      : i18n.getMessage('Legal request');
  }

  // The platform reports success even when the action script stops, so check the real State.
  _afterSend = async () => {
    const {sysId, stateValue} = this.loaderData || {};
    if (this._checking || !sysId) return;
    this._checking = true;
    try {
      const summary = await fetchRequestSummary(sysId);
      if (!summary || summary.stateValue === stateValue) return;
      if (summary.stateValue === REQUEST_STATE.CANCELLED) {
        navigate(`/request/${sysId}?cancelled=1`);
      } else if (stateValue === REQUEST_STATE.AWAITING_REQUESTER) {
        navigate(`/request/${sysId}?sent=1`);
      } else {
        navigate(`/request/${sysId}?updated=1`);
      }
    } finally {
      this._checking = false;
    }
  };

  _formHandlers = {
    onSubmitSucceeded: this._afterSend
  };

  _onSignatureDone = () => {
    const {sysId} = this.loaderData || {};
    if (sysId) navigate(`/request/${sysId}?signed=1`);
  };

  _onOpenRecord = (table, sysId) => {
    if (table === REQUEST_TABLE && sysId === this.loaderData?.sysId) this._afterSend();
  };

  _renderStatus(kind, text) {
    return html`
      <div role="status">
        <div class="aiux-alert aiux-alert-${kind} aiux-alert-soft">
          <span class="break-words">${text}</span>
        </div>
      </div>
    `;
  }

  _renderSubmitted(number) {
    return html`
      <div role="status">
        <div class="aiux-alert aiux-alert-success aiux-alert-soft">
          <span class="break-words">
            ${number
              ? i18n.getMessage('Request {0} submitted. Legal will review it.', [number])
              : i18n.getMessage('Request submitted. Legal will review it.')}
          </span>
        </div>
      </div>
    `;
  }

  render() {
    const {sysId, data, number, state, stateValue, active, task, submitted, sent, signed, cancelled, updated, basePath} =
      this.loaderData || {};
    const awaiting = stateValue === REQUEST_STATE.AWAITING_REQUESTER;
    const valid = SYS_ID_PATTERN.test(sysId || '');
    return html`
      <div class="mx-auto flex max-w-4xl flex-col max-sm:-mx-4 max-sm:py-3 sm:p-4 lg:p-8">
        <div class="aiux-card border border-base-300 border-t-4 border-t-accent bg-base-100 shadow-sm max-sm:rounded-none max-sm:border-x-0 max-sm:shadow-none">
          <div class="aiux-card-body gap-6 max-sm:!px-4 max-sm:!pb-4 max-sm:!pt-5">
            <header class="flex flex-col gap-2">
              ${renderBreadcrumb(basePath, number || i18n.getMessage('Legal request'))}
              <div class="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <h1 class="font-display break-words text-2xl font-semibold sm:text-3xl tracking-tight text-text-primary">
                  ${this._pageTitle()}
                </h1>
                ${state
                  ? html`<span class="aiux-badge aiux-badge-primary aiux-badge-outline max-sm:aiux-badge-lg">
                      <span class="sr-only">${i18n.getMessage('State')}: </span>${state}
                    </span>`
                  : nothing}
              </div>
            </header>
            ${valid
              ? html`${submitted ? this._renderSubmitted(number) : nothing}
                  ${sent
                    ? this._renderStatus('success', i18n.getMessage('Sent to Legal. You can follow the next steps here.'))
                    : nothing}
                  ${signed
                    ? this._renderStatus('success', i18n.getMessage('Signed document received. Legal will finish your request.'))
                    : nothing}
                  ${cancelled ? this._renderStatus('info', i18n.getMessage('This request was cancelled.')) : nothing}
                  ${updated ? this._renderStatus('success', i18n.getMessage('Request updated.')) : nothing}
                  ${task
                    ? html`<x-2324809-legalux-signature-task
                        .taskSysId=${task.sysId}
                        .taskNumber=${task.number}
                        .data=${task.data}
                        @signature-done=${this._onSignatureDone}
                      ></x-2324809-legalux-signature-task>`
                    : nothing}
                  ${awaiting
                    ? this._renderStatus(
                        'warning',
                        i18n.getMessage('Legal needs your answer. Add a comment, attach a new file if needed, then select Send to Legal.')
                      )
                    : nothing}
                  ${this._renderRecord(sysId, data, awaiting, active)}`
              : html`<div class="aiux-alert aiux-alert-warning aiux-alert-soft" role="alert">
                  <span>${i18n.getMessage('This request link is not valid.')}</span>
                </div>`}
          </div>
        </div>
      </div>
    `;
  }

  _renderRecord(sysId, data, awaiting, active) {
    return html`
      <aiux-record-provider
        .data=${data}
        table=${data ? nothing : REQUEST_TABLE}
        sysId=${data ? nothing : sysId}
        forced-view-name=${data ? nothing : VIEWS.DETAIL}
        .requiredAPIs=${REQUESTER_RECORD_APIS}
        hide-related-lists
        hide-related-links
        .formHandlers=${this._formHandlers}
        .onOpenRecord=${this._onOpenRecord}
      >
        <div class="record-area flex flex-col gap-6">
            ${awaiting
              ? html`
                  <aiux-record-form layout-variant="flat"></aiux-record-form>
                  <section class="flex flex-col gap-2" aria-labelledby="request-files-heading">
                    <h2 id="request-files-heading" class="text-base font-semibold text-text-primary">
                      ${i18n.getMessage('Documents')}
                    </h2>
                    <aiux-record-core-attachment
                      table=${REQUEST_TABLE}
                      .sysId=${sysId}
                      mode="compact"
                      fileManagementHeader=${i18n.getMessage('Attachments')}
                    ></aiux-record-core-attachment>
                  </section>
                `
              : html`<aiux-record-form
                layout-variant="flat"
                edit-mode="display-only"
                hide-section-headers
              ></aiux-record-form>`}
          ${active && this._clientReady
            ? html`<div class="flex justify-end"><aiux-record-actions></aiux-record-actions></div>`
            : nothing}
        </div>
      </aiux-record-provider>
    `;
  }
}
