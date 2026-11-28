import {html, css} from 'lit';
import {customElement, state} from 'lit/decorators.js';
import {keyed} from 'lit/directives/keyed.js';
import {AIUXElement, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {navigate} from '@servicenow/aiux/aiux-client';
import '@servicenow/aiux/aiux-components-list';
import '../../components/request-list.js';
import {ListDataManager} from '@servicenow/aiux/aiux-components-list';
import {setDocumentTitle} from '../../utils/document-title.js';
import {REQUEST_TABLE, VIEWS, isMe} from '../../utils/legal-request.js';
import {PHONE_QUERY} from '../../utils/mobile-nav.js';

const {title, global} = decorators;

// Only requests the user opened; fixed so it can't be filtered away.
const SCOPE = isMe('opened_by');
const DEFAULT_ORDER = 'ORDERBYDESCsys_updated_on';
const CARD_CONFIG = {
  gallery: {
    fields: {
      tagline: {column: 'request_type'},
      heading: {column: 'number'},
      metadata: {column: 'state'},
      bodyText: {column: 'short_description'},
      footer: {column: 'sys_updated_on'}
    },
    options: {fullWidth: true}
  }
};

@customElement('x-2324809-legalux-my-requests-page')
@title('My requests')
@global(false)
export default class MyRequestsPage extends AIUXElement {
  static styles = css`
    :host {
      display: contents;
    }
    @media (max-width: 640px) {
      :host(:not([data-layout-ready])) section {
        visibility: hidden;
      }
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

  @state() _phone = false;

  async firstUpdated() {
    setDocumentTitle(i18n.getMessage('My requests'));
    this._phoneQuery = window.matchMedia(PHONE_QUERY);
    this._phone = this._phoneQuery.matches;
    this._phoneQuery.addEventListener('change', this._onPhoneChange);
    await this.updateComplete;
    this.toggleAttribute('data-layout-ready', true);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._phoneQuery?.removeEventListener('change', this._onPhoneChange);
  }

  _onPhoneChange = e => {
    this._phone = e.matches;
  };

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
      <div class="mx-auto flex max-w-6xl flex-col max-sm:-mx-4 max-sm:py-3 sm:gap-6 sm:p-4 lg:p-8">
        <h1 class="sr-only">${i18n.getMessage('My requests')}</h1>
        <section class="aiux-card border border-base-300 border-t-4 border-t-accent bg-base-100 shadow-sm max-sm:rounded-none max-sm:border-x-0 max-sm:shadow-none">
          <div class="aiux-card-body p-6 max-sm:!px-4 max-sm:!pb-3 max-sm:!pt-6">
            ${keyed(
              this._phone,
              html`<x-2324809-legalux-request-list
              table=${REQUEST_TABLE}
              .query=${DEFAULT_ORDER}
              .fixedQuery=${SCOPE}
              .view=${VIEWS.LIST}
              .data=${data}
              .layouts=${this._phone ? 'gallery' : 'list'}
              .layoutConfig=${CARD_CONFIG}
              .listOptions=${{
                heading: i18n.getMessage('My requests'),
                headerSize: 'md',
                subtitle: i18n.getMessage('Requests you opened'),
                showSubtitle: true,
                selectionEnabled: false,
                selectAllEnabled: false,
                showRefreshButton: true,
                showZingSearch: true,
                showConditionBuilderButton: false,
                showEditColumnsButton: false,
                showCopyURLButton: false,
                showCount: true,
                showReadableFixedQuery: false,
                showFilterOverview: !this._phone,
                showEditRowAction: false,
                showActivityPanelButton: false
              }}
              @aiux-list-connected:reference-link-clicked=${this._openRequest}
              @aiux-list-connected:ui-action-clicked=${this._onUIAction}
            ></x-2324809-legalux-request-list>`
            )}
          </div>
        </section>
      </div>
    `;
  }
}
