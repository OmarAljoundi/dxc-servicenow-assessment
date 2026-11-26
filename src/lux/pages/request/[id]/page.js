import {html, css, nothing} from 'lit';
import {customElement} from 'lit/decorators.js';
import {AIUXElement, aiuxFetch, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {RecordDataManager} from '@servicenow/aiux/aiux-components-record';
import {setHeaderConfig} from '@servicenow/aiux/aiux-components-nav';
import {setDocumentTitle} from '../../../utils/document-title.js';

const {title, global} = decorators;

const TABLE = 'x_2324809_legal_request';
// Same fields as the New request form, plus the Activities element, which the
// timeline needs. Kept separate so the New request form has no empty activity box.
const FORM_VIEW = 'requester_detail';
const SYS_ID_PATTERN = /^[0-9a-f]{32}$/;

// Reads only the number and the State label for the heading. The Table API
// applies the user's read ACLs, so a requester only gets her own requests.
async function fetchRequestSummary(sysId) {
  const params = new URLSearchParams({
    sysparm_fields: 'number,state',
    sysparm_display_value: 'true'
  });
  const response = await aiuxFetch(`/api/now/table/${TABLE}/${sysId}?${params}`, {
    headers: {Accept: 'application/json'}
  });
  if (!response.ok) return null;
  const json = await response.json();
  const result = json?.result;
  if (!result?.number) return null;
  return {number: result.number, state: result.state || ''};
}

@customElement('x-2324809-legalux-request-page')
@title('Legal request')
@global(false)
export default class RequestPage extends AIUXElement {
  static styles = css`
    :host {
      display: block;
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
    if (!SYS_ID_PATTERN.test(sysId)) {
      return {sysId, data: null, number: null, state: '', submitted};
    }
    const [recordResult, summaryResult] = await Promise.allSettled([
      RecordDataManager.fetchRecord({table: TABLE, sysId, forcedViewName: FORM_VIEW}),
      fetchRequestSummary(sysId)
    ]);
    const summary = summaryResult.status === 'fulfilled' ? summaryResult.value : null;
    return {
      sysId,
      data: recordResult.status === 'fulfilled' ? recordResult.value : null,
      number: summary?.number || null,
      state: summary?.state || '',
      submitted
    };
  }

  connectedCallback() {
    super.connectedCallback();
    setHeaderConfig(this, {title: i18n.getMessage('Legal request')});
  }

  firstUpdated() {
    setDocumentTitle(this._pageTitle());
  }

  _pageTitle() {
    const {number} = this.loaderData || {};
    return number
      ? i18n.getMessage('Legal request {0}', [number])
      : i18n.getMessage('Legal request');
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
    const {sysId, data, number, state, submitted} = this.loaderData || {};
    const valid = SYS_ID_PATTERN.test(sysId || '');
    return html`
      <div class="mx-auto flex max-w-4xl flex-col gap-6 p-4 lg:p-8">
        <div class="flex flex-wrap items-center gap-3">
          <h1 class="break-words text-3xl font-bold tracking-tight text-text-primary">
            ${this._pageTitle()}
          </h1>
          ${state
            ? html`<span class="aiux-badge aiux-badge-primary aiux-badge-outline">
                <span class="sr-only">${i18n.getMessage('State')}: </span>${state}
              </span>`
            : nothing}
        </div>
        ${valid
          ? html`${submitted ? this._renderSubmitted(number) : nothing}
              ${this._renderRecord(sysId, data)}`
          : html`<div class="aiux-alert aiux-alert-warning aiux-alert-soft" role="alert">
              <span>${i18n.getMessage('This request link is not valid.')}</span>
            </div>`}
      </div>
    `;
  }

  _renderRecord(sysId, data) {
    // The timeline (Activities) comes from the requester_detail view.
    return html`
      <aiux-record-provider
        .data=${data}
        table=${data ? nothing : TABLE}
        sysId=${data ? nothing : sysId}
        forced-view-name=${data ? nothing : FORM_VIEW}
        hide-related-lists
        hide-related-links
      >
        <div class="aiux-card border border-base-300 bg-base-100 shadow-sm">
          <div class="aiux-card-body">
            <aiux-record-form layout-variant="flat" edit-mode="display-only"></aiux-record-form>
          </div>
        </div>
      </aiux-record-provider>
    `;
  }
}
