import {html, css, nothing} from 'lit';
import {customElement} from 'lit/decorators.js';
import {repeat} from 'lit/directives/repeat.js';
import {AIUXElement, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {navigate} from '@servicenow/aiux/aiux-client';
import {RecordDataManager} from '@servicenow/aiux/aiux-components-record';
import {setHeaderConfig} from '@servicenow/aiux/aiux-components-nav';
import {setDocumentTitle} from '../../utils/document-title.js';
import './components/legal-request-attachments.js';

const {title, global} = decorators;

const TABLE = 'x_2324809_legal_request';
const FORM_VIEW = 'requester';
const ERROR_TYPES = ['error', 'critical', 'high', 'warning', 'moderate'];

@customElement('x-2324809-legalux-new-request-page')
@title('New legal request')
@global(false)
export default class NewRequestPage extends AIUXElement {
  static properties = {
    _messages: {type: Array, state: true}
  };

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

  constructor() {
    super();
    this._messages = [];
  }

  static async loader() {
    const data = await RecordDataManager.fetchRecord({
      table: TABLE,
      sysId: '-1',
      forcedViewName: FORM_VIEW
    }).catch(() => null);
    return {data};
  }

  connectedCallback() {
    super.connectedCallback();
    // transient: after Submit, the back link goes to the page before this one
    // (My requests), not back to an empty form.
    setHeaderConfig(this, {title: i18n.getMessage('New request'), transient: true});
  }

  firstUpdated() {
    setDocumentTitle(i18n.getMessage('New legal request'));
  }

  _notifications = {
    onAdd: (type, message, _preventDuplicates, id, messageHtml) => {
      if (!message) return;
      const fromServer = messageHtml === undefined;
      if (this._isGenericSubmitError(type, fromServer)) {
        this._submitPending = false;
        return;
      }
      const key = id || `${type}:${message}`;
      if (this._messages.some(m => m.key === key)) return;
      this._messages = [...this._messages, {key, type, message, fromServer}];
    },
    onRemove: id => {
      this._messages = this._messages.filter(m => m.key !== id);
    },
    onClear: () => this._clearMessages()
  };

  _submitPending = false;

  _formHandlers = {
    onSubmit: () => {
      this._clearMessages();
      this._submitPending = true;
    },
    onSubmitSucceeded: () => {
      this._submitPending = false;
    },
    onSubmitFailed: () => {
      this._submitPending = false;
    }
  };

  _isGenericSubmitError(type, fromServer) {
    return (
      this._submitPending &&
      !fromServer &&
      ERROR_TYPES.includes(type) &&
      this._messages.some(m => m.fromServer && ERROR_TYPES.includes(m.type))
    );
  }

  _clearMessages = () => {
    if (this._messages.length) this._messages = [];
  };

  _onOpenRecord = (table, sysId) => {
    if (table === TABLE && sysId && sysId !== '-1') {
      navigate(`/request/${sysId}?submitted=1`);
    }
  };

  _renderMessages() {
    return html`
      <div role="alert" class="flex flex-col gap-2">
        ${repeat(
          this._messages.filter(m => ERROR_TYPES.includes(m.type)),
          m => m.key,
          m => html`<div class="aiux-alert aiux-alert-error aiux-alert-soft">
            <span class="break-words">${m.message}</span>
          </div>`
        )}
      </div>
      <div role="status" class="flex flex-col gap-2">
        ${repeat(
          this._messages.filter(m => !ERROR_TYPES.includes(m.type)),
          m => m.key,
          m => html`<div class="aiux-alert aiux-alert-info aiux-alert-soft">
            <span class="break-words">${m.message}</span>
          </div>`
        )}
      </div>
    `;
  }

  render() {
    const {data} = this.loaderData || {};
    return html`
      <div class="mx-auto flex max-w-4xl flex-col gap-6 p-4 lg:p-8">
        <header class="flex flex-col gap-2">
          <h1 class="break-words text-3xl font-bold tracking-tight text-text-primary">
            ${i18n.getMessage('New legal request')}
          </h1>
          <p class="max-w-3xl text-sm text-text-secondary">
            ${i18n.getMessage('Ask Legal for an NDA, a contract review or a legal opinion. Fields marked with an asterisk are required.')}
          </p>
        </header>

        <aiux-record-provider
          .data=${data}
          table=${data ? nothing : TABLE}
          sysId=${data ? nothing : '-1'}
          forced-view-name=${data ? nothing : FORM_VIEW}
          hide-related-lists
          hide-related-links
          .notifications=${this._notifications}
          .formHandlers=${this._formHandlers}
          .onOpenRecord=${this._onOpenRecord}
        >
          <div class="aiux-card border border-base-300 bg-base-100 shadow-sm">
            <div class="aiux-card-body gap-6">
              <aiux-record-form layout-variant="flat"></aiux-record-form>
              <x-2324809-legalux-legal-request-attachments
                @aiux-record-core-attachment:upload-succeeded=${this._clearMessages}
              ></x-2324809-legalux-legal-request-attachments>
              ${this._renderMessages()}
              <div class="flex justify-end">
                <aiux-record-actions></aiux-record-actions>
              </div>
            </div>
          </div>
        </aiux-record-provider>
      </div>
    `;
  }
}
