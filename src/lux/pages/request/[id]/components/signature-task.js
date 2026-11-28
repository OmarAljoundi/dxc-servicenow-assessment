import {html, css, nothing} from 'lit';
import {customElement, property, state} from 'lit/decorators.js';
import {AIUXElement, aiuxFetch} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import '@servicenow/aiux/aiux-components-attachment';
import {useDesktopFormLayout} from '../../../../utils/form-layout.js';
import {TASK_TABLE, TASK_TYPE_SIGNATURE, VIEWS, REQUESTER_RECORD_APIS, isMe} from '../../../../utils/legal-request.js';


export async function fetchMySignatureTask(requestSysId) {
  const params = new URLSearchParams({
    sysparm_query: `legal_request=${requestSysId}^task_type=${TASK_TYPE_SIGNATURE}^active=true^${isMe('assigned_to')}`,
    sysparm_fields: 'sys_id,number',
    sysparm_limit: '1'
  });
  const response = await aiuxFetch(`/api/now/table/${TASK_TABLE}?${params}`, {
    headers: {Accept: 'application/json'}
  });
  if (!response.ok) return null;
  const json = await response.json();
  const task = json?.result?.[0];
  return task?.sys_id ? {sysId: task.sys_id, number: task.number} : null;
}

async function isTaskClosed(taskSysId) {
  const params = new URLSearchParams({sysparm_fields: 'active'});
  const response = await aiuxFetch(`/api/now/table/${TASK_TABLE}/${taskSysId}?${params}`, {
    headers: {Accept: 'application/json'}
  });
  if (!response.ok) return false;
  const json = await response.json();
  return json?.result?.active === 'false';
}

@customElement('x-2324809-legalux-signature-task')
export class SignatureTask extends AIUXElement {
  static styles = css`
    :host {
      display: block;
    }
  `;

  @property({type: String}) taskSysId = '';
  @property({type: String}) taskNumber = '';
  @property({attribute: false}) data = null;
  @state() _clientReady = false;

  firstUpdated() {
    this._clientReady = true;
    useDesktopFormLayout(this.renderRoot);
  }

  _checkDone = async () => {
    if (this._checking || !this.taskSysId) return;
    this._checking = true;
    try {
      if (await isTaskClosed(this.taskSysId)) {
        this.dispatchEvent(new CustomEvent('signature-done', {bubbles: true, composed: true}));
      }
    } finally {
      this._checking = false;
    }
  };

  _formHandlers = {
    onSubmitSucceeded: this._checkDone
  };

  _onOpenRecord = (table, sysId) => {
    if (table === TASK_TABLE && sysId === this.taskSysId) this._checkDone();
  };

  render() {
    return html`
      <aiux-record-provider
        .data=${this.data}
        table=${this.data ? nothing : TASK_TABLE}
        sysId=${this.data ? nothing : this.taskSysId}
        forced-view-name=${this.data ? nothing : VIEWS.DETAIL}
        .requiredAPIs=${REQUESTER_RECORD_APIS}
        hide-related-lists
        hide-related-links
        .formHandlers=${this._formHandlers}
        .onOpenRecord=${this._onOpenRecord}
      >
        <section
          class="aiux-card border border-warning bg-base-100 shadow-sm"
          aria-labelledby="signature-heading"
        >
          <div class="aiux-card-body gap-4 max-sm:!p-3">
            <h2 id="signature-heading" class="flex flex-wrap items-baseline gap-x-2 text-lg font-semibold text-text-primary">
              ${i18n.getMessage('Signature needed')}
              <span class="text-sm font-normal text-text-secondary">${this.taskNumber}</span>
            </h2>
            <p class="text-sm text-text-secondary">
              ${i18n.getMessage('Download the document, sign it, upload the signed file here, then select Mark as signed.')}
            </p>
            <aiux-record-form
                layout-variant="flat"
                edit-mode="display-only"
                hide-section-headers
              ></aiux-record-form>
            <aiux-record-core-attachment
              table=${TASK_TABLE}
              .sysId=${this.taskSysId}
              mode="compact"
              fileManagementHeader=${i18n.getMessage('Signed document')}
            ></aiux-record-core-attachment>
            <div class="flex justify-end">
              ${this._clientReady ? html`<aiux-record-actions></aiux-record-actions>` : nothing}
            </div>
          </div>
        </section>
      </aiux-record-provider>
    `;
  }
}
