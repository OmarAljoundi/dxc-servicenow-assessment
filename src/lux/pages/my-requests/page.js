import {html, css} from 'lit';
import {customElement} from 'lit/decorators.js';
import {AIUXElement, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {navigate} from '@servicenow/aiux/aiux-client';
import '@servicenow/aiux/aiux-components-list';
import {ListDataManager} from '@servicenow/aiux/aiux-components-list';
import {setDocumentTitle} from '../../utils/document-title.js';

const {title, global} = decorators;

const TABLE = 'x_2324809_legal_request';
// The requester list layout on the instance decides the columns.
const LIST_VIEW = 'requester';
// The page's identity: only requests the user opened ("Me" dynamic filter).
// Kept in fixedQuery so the user can't filter it away. Security is still
// enforced by the L-30 read ACL on the instance.
const SCOPE = 'opened_byDYNAMIC90d1921e5f510100a9ad2572f2b477fe';
const DEFAULT_ORDER = 'ORDERBYDESCsys_updated_on';

@customElement('x-2324809-legalux-my-requests-page')
@title('My requests')
@global(false)
export default class MyRequestsPage extends AIUXElement {
  // display: contents keeps the nav layout's height chain, so the list sizes
  // correctly (see the Lux list page recipe).
  static styles = css`
    :host {
      display: contents;
    }
  `;

  static async loader() {
    const data = await ListDataManager.fetch({
      table: TABLE,
      query: DEFAULT_ORDER,
      fixedQuery: SCOPE,
      view: LIST_VIEW
    }).catch(() => null);
    return {data};
  }

  firstUpdated() {
    setDocumentTitle(i18n.getMessage('My requests'));
  }

  _openRequest = e => {
    const {referenceTable, referenceSysId, listTable, listSysId} = e.detail || {};
    // A click on the row (or its number) opens the request. Clicks on other
    // reference fields are ignored: requesters have no page for those.
    if ((referenceTable || listTable) !== TABLE) return;
    const sysId = referenceTable === TABLE ? referenceSysId : listSysId;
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
              table=${TABLE}
              .query=${DEFAULT_ORDER}
              .fixedQuery=${SCOPE}
              .view=${LIST_VIEW}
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
                // Requesters can't edit rows (no write ACL), so no pencil.
                showEditRowAction: false,
                // No activity panel button; column filters stay on.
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
