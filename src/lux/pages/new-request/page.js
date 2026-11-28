import {html, css, nothing} from 'lit';
import {customElement} from 'lit/decorators.js';
import {repeat} from 'lit/directives/repeat.js';
import {AIUXElement, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {navigate} from '@servicenow/aiux/aiux-client';
import {RecordDataManager} from '@servicenow/aiux/aiux-components-record';
import {setDocumentTitle} from '../../utils/document-title.js';
import {REQUEST_TABLE, VIEWS, REQUESTER_RECORD_APIS} from '../../utils/legal-request.js';
import {renderBreadcrumb} from '../../utils/breadcrumb.js';
import {useDesktopFormLayout} from '../../utils/form-layout.js';
import './components/legal-request-attachments.js';

const {title, global} = decorators;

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
    @media (max-width: 768px) {
      :host(:not([data-form-ready])) aiux-record-form {
        visibility: hidden;
      }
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

  static async loader(ctx) {
    const data = await RecordDataManager.fetchRecord(
      {table: REQUEST_TABLE, sysId: '-1', forcedViewName: VIEWS.NEW_REQUEST},
      REQUESTER_RECORD_APIS
    ).catch(() => null);
    return {data, basePath: ctx?.basePath || ''};
  }

  firstUpdated() {
    setDocumentTitle(i18n.getMessage('New legal request'));
    this._revealForm();
  }

  async _revealForm() {
    await useDesktopFormLayout(this.renderRoot);
    this.toggleAttribute('data-form-ready', true);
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
    if (table === REQUEST_TABLE && sysId && sysId !== '-1') {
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
    const {data, basePath} = this.loaderData || {};
    return html`
      <div class="mx-auto flex max-w-4xl flex-col max-sm:-mx-4 max-sm:py-3 sm:p-4 lg:p-8">
        <aiux-record-provider
          .data=${data}
          table=${data ? nothing : REQUEST_TABLE}
          sysId=${data ? nothing : '-1'}
          forced-view-name=${data ? nothing : VIEWS.NEW_REQUEST}
          .requiredAPIs=${REQUESTER_RECORD_APIS}
          hide-related-lists
          hide-related-links
          .notifications=${this._notifications}
          .formHandlers=${this._formHandlers}
          .onOpenRecord=${this._onOpenRecord}
        >
          <div class="aiux-card border border-base-300 border-t-4 border-t-accent bg-base-100 shadow-sm max-sm:rounded-none max-sm:border-x-0 max-sm:shadow-none">
            <div class="aiux-card-body gap-6 max-sm:!px-4 max-sm:!pb-4 max-sm:!pt-5">
              <header class="flex flex-col gap-2">
                ${renderBreadcrumb(basePath, i18n.getMessage('New request'))}
                <h1 class="font-display break-words text-2xl font-semibold sm:text-3xl tracking-tight text-text-primary">
                  ${i18n.getMessage('New legal request')}
                </h1>
                <p class="max-w-3xl text-sm text-text-secondary">
                  ${i18n.getMessage('Ask Legal for an NDA, a contract review or a legal opinion. Fields marked with an asterisk are required.')}
                </p>
              </header>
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
