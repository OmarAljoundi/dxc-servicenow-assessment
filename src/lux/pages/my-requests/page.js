import {html, css} from 'lit';
import {customElement} from 'lit/decorators.js';
import {AIUXElement, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {navigate} from '@servicenow/aiux/aiux-client';
import '@servicenow/aiux/aiux-components-list';
import {ListDataManager} from '@servicenow/aiux/aiux-components-list';
import {setDocumentTitle} from '../../utils/document-title.js';
import {REQUEST_TABLE, VIEWS, isMe} from '../../utils/legal-request.js';

const {title, global} = decorators;

// Only requests the user opened; fixed so it can't be filtered away.
const SCOPE = isMe('opened_by');
const DEFAULT_ORDER = 'ORDERBYDESCsys_updated_on';

@customElement('x-2324809-legalux-my-requests-page')
@title('My requests')
@global(false)
export default class MyRequestsPage extends AIUXElement {
  static styles = css`
    :host {
      display: contents;
    }
  `;

  static async loader() {
    const data = await ListDataManager.fetch({
      table: REQUEST_TABLE,
      query: DEFAULT_ORDER,
      fixedQuery: SCOPE,
      view: VIEWS.LIST
    }).catch(() => null);
    return {data};
  }

  firstUpdated() {
    setDocumentTitle(i18n.getMessage('My requests'));
  }

  _openRequest = e => {
    const {referenceTable, referenceSysId, listTable, listSysId} = e.detail || {};
    if ((referenceTable || listTable) !== REQUEST_TABLE) return;
    const sysId = referenceTable === REQUEST_TABLE ? referenceSysId : listSysId;
    if (sysId) navigate(`/request/${sysId}`);
  };

  _onUIAction = e => {
    const {uiAction} = e.detail || {};
    if (uiAction?.name === 'new_record') navigate('/new-request');
  };

  render() {
    const {data} = this.loaderData || {};
    return html`
      <div class="mx-auto flex max-w-6xl flex-col gap-6 p-4 lg:p-8">
        <header class="flex flex-col gap-2">
          <h1 class="break-words text-3xl font-bold tracking-tight text-text-primary">
            ${i18n.getMessage('My requests')}
          </h1>
          <p class="max-w-3xl text-sm text-text-secondary">
            ${i18n.getMessage('Legal requests you have opened. Select a request to see its status and timeline.')}
          </p>
        </header>
        <section class="aiux-card border border-base-300 bg-base-100 shadow-sm">
          <div class="aiux-card-body p-6">
            <aiux-list-connected
              table=${REQUEST_TABLE}
              .query=${DEFAULT_ORDER}
              .fixedQuery=${SCOPE}
              .view=${VIEWS.LIST}
              .data=${data}
              .listOptions=${{
                heading: i18n.getMessage('My requests'),
                selectionEnabled: false,
                selectAllEnabled: false,
                showRefreshButton: true,
                showZingSearch: true,
                showConditionBuilderButton: false,
                showEditColumnsButton: false,
                showCopyURLButton: false,
                showCount: true,
                showReadableFixedQuery: false,
                showEditRowAction: false,
                showActivityPanelButton: false
              }}
              @aiux-list-connected:reference-link-clicked=${this._openRequest}
              @aiux-list-connected:ui-action-clicked=${this._onUIAction}
            ></aiux-list-connected>
          </div>
        </section>
      </div>
    `;
  }
}
