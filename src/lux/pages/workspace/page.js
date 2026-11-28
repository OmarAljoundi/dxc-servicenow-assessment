import {html, css, nothing} from 'lit';
import {customElement, state} from 'lit/decorators.js';
import {repeat} from 'lit/directives/repeat.js';
import {AIUXElement, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {setDocumentTitle} from '../../utils/document-title.js';
import {REQUEST_STATE, platformRecordPath} from '../../utils/legal-request.js';
import {fetchCounts, fetchRequestPage, HEALTH, PAGE_SIZE, UNASSIGNED} from './workspace-data.js';

const {title, global, acl} = decorators;

const UNPRESSED = '!border-base-300 !bg-base-200 text-text-primary hover:!bg-base-300';
const HEALTH_COUNT = {
  [HEALTH.LATE]: 'text-error',
  [HEALTH.AT_RISK]: 'text-warning',
  [HEALTH.ON_TRACK]: 'text-success'
};
const HEALTH_BADGE = {
  [HEALTH.LATE]: 'aiux-badge-error',
  [HEALTH.AT_RISK]: 'aiux-badge-warning',
  [HEALTH.ON_TRACK]: 'aiux-badge-success',
  [HEALTH.PAUSED]: 'aiux-badge-neutral',
  [HEALTH.NONE]: 'aiux-badge-ghost'
};

@customElement('x-2324809-legalux-workspace-page')
@title('Legal workspace')
@global(false)
@acl([
  {
    roles: [
      'x_2324809_legal.triage',
      'x_2324809_legal.counsel',
      'x_2324809_legal.compliance',
      'x_2324809_legal.general_counsel'
    ]
  }
])
export default class WorkspacePage extends AIUXElement {
  static styles = css`
    :host {
      display: block;
    }
    @media (forced-colors: active) {
      .tile,
      .aiux-badge {
        border: 1px solid CanvasText;
      }
      .tile[aria-pressed='true'] {
        background-color: SelectedItem;
        color: SelectedItemText;
        forced-color-adjust: none;
      }
    }
  `;

  static async loader(ctx) {
    const [counts, list] = await Promise.allSettled([fetchCounts(), fetchRequestPage()]);
    const origin = ctx?.protocol && ctx?.hostname ? `${ctx.protocol}://${ctx.hostname}` : '';
    return {
      counts: counts.status === 'fulfilled' ? counts.value : null,
      list: list.status === 'fulfilled' ? list.value : null,
      origin
    };
  }

  @state() _stage = '';
  @state() _owner = '';
  @state() _health = '';
  @state() _list = null;
  @state() _loading = false;
  @state() _failed = false;

  firstUpdated() {
    setDocumentTitle(i18n.getMessage('Legal workspace'));
  }

  _stageLabel(value) {
    switch (value) {
      case REQUEST_STATE.SUBMITTED:
        return i18n.getMessage('New');
      case REQUEST_STATE.AWAITING_APPROVAL:
        return i18n.getMessage('Awaiting approval');
      case REQUEST_STATE.AWAITING_REQUESTER:
        return i18n.getMessage('Awaiting requester');
      case REQUEST_STATE.IN_PROGRESS:
        return i18n.getMessage('In progress');
      case REQUEST_STATE.AWAITING_SIGNATURE:
        return i18n.getMessage('Awaiting signature');
      default:
        return '';
    }
  }

  _healthLabel(value) {
    switch (value) {
      case HEALTH.LATE:
        return i18n.getMessage('Late');
      case HEALTH.AT_RISK:
        return i18n.getMessage('At risk');
      case HEALTH.ON_TRACK:
        return i18n.getMessage('On track');
      case HEALTH.PAUSED:
        return i18n.getMessage('Paused');
      default:
        return i18n.getMessage('No deadline');
    }
  }

  _toggle(field, value) {
    this[field] = this[field] === value ? '' : value;
    this._load(1);
  }

  _clearFilters = () => {
    this._stage = '';
    this._owner = '';
    this._health = '';
    this._load(1);
  };

  async _load(page) {
    const filters = {stage: this._stage, owner: this._owner, health: this._health};
    const requestId = (this._requestId = (this._requestId || 0) + 1);
    this._loading = true;
    this._failed = false;
    try {
      const list = await fetchRequestPage(filters, page);
      if (requestId === this._requestId) this._list = list;
    } catch {
      if (requestId === this._requestId) this._failed = true;
    } finally {
      if (requestId === this._requestId) this._loading = false;
    }
  }

  _renderTile(field, value, label, count, countClass = '') {
    const pressed = this[field] === value;
    return html`
      <button
        type="button"
        class="tile aiux-btn h-auto min-h-16 flex-col items-start gap-1 px-4 py-3 text-left ${pressed
          ? 'aiux-btn-primary'
          : UNPRESSED}"
        aria-pressed=${pressed ? 'true' : 'false'}
        @click=${() => this._toggle(field, value)}
      >
        <span class="text-2xl font-semibold leading-none ${pressed ? '' : countClass}">${count}</span>
        <span class="break-words text-sm font-normal">${label}</span>
      </button>
    `;
  }

  _renderStages(counts) {
    return html`
      <section class="flex flex-col gap-3" aria-labelledby="workspace-stages">
        <h2 id="workspace-stages" class="text-base font-semibold text-text-primary">
          ${i18n.getMessage('Work by stage')}
        </h2>
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          ${counts.stages.map(stage =>
            this._renderTile('_stage', stage.value, this._stageLabel(stage.value), stage.count)
          )}
        </div>
      </section>
    `;
  }

  _renderHealth(counts) {
    return html`
      <section class="flex flex-col gap-3" aria-labelledby="workspace-health">
        <h2 id="workspace-health" class="text-base font-semibold text-text-primary">
          ${i18n.getMessage('Deadline health')}
        </h2>
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
          ${counts.health.map(health =>
            this._renderTile(
              '_health',
              health.value,
              this._healthLabel(health.value),
              health.count,
              HEALTH_COUNT[health.value]
            )
          )}
        </div>
      </section>
    `;
  }

  _renderOwners(counts) {
    return html`
      <section class="flex flex-col gap-3" aria-labelledby="workspace-owners">
        <h2 id="workspace-owners" class="text-base font-semibold text-text-primary">
          ${i18n.getMessage('Who is working on what')}
        </h2>
        <ul class="flex flex-wrap gap-2">
          ${repeat(
            counts.owners,
            owner => owner.id,
            owner => {
              const pressed = this._owner === owner.id;
              return html`<li>
                <button
                  type="button"
                  class="tile aiux-btn aiux-btn-sm min-h-11 gap-2 ${pressed ? 'aiux-btn-primary' : UNPRESSED}"
                  aria-pressed=${pressed ? 'true' : 'false'}
                  @click=${() => this._toggle('_owner', owner.id)}
                >
                  <span class="break-words font-normal">
                    ${owner.id === UNASSIGNED ? i18n.getMessage('Unassigned') : owner.name}
                  </span>
                  <span class="font-semibold ${pressed ? '' : 'text-text-secondary'}">${owner.count}</span>
                </button>
              </li>`;
            }
          )}
        </ul>
      </section>
    `;
  }

  _renderRecordLink(request, extraClass = '') {
    const origin = this.loaderData?.origin || '';
    return html`<a
      class="aiux-link aiux-link-primary ${extraClass}"
      href="${origin}${platformRecordPath(request.sysId)}"
      target="_blank"
      rel="noopener"
    >
      ${request.number}<span class="sr-only"> ${i18n.getMessage('(opens in a new tab)')}</span>
    </a>`;
  }

  _renderHealthBadge(request) {
    return html`<span class="aiux-badge ${HEALTH_BADGE[request.health]} whitespace-nowrap">
      ${this._healthLabel(request.health)}
    </span>`;
  }

  _renderTable(visible) {
    return html`
      <div class="overflow-x-auto max-sm:hidden">
        <table class="aiux-table">
          <caption class="sr-only">
            ${i18n.getMessage('Open legal requests')}
          </caption>
          <thead>
            <tr>
              <th scope="col">${i18n.getMessage('Number')}</th>
              <th scope="col">${i18n.getMessage('Type')}</th>
              <th scope="col">${i18n.getMessage('Stage')}</th>
              <th scope="col">${i18n.getMessage('Owner')}</th>
              <th scope="col">${i18n.getMessage('Deadline')}</th>
              <th scope="col">${i18n.getMessage('Due')}</th>
            </tr>
          </thead>
          <tbody>
            ${repeat(
              visible,
              request => request.sysId,
              request => html`<tr>
                <th scope="row" class="font-normal">
                  ${this._renderRecordLink(request)}
                  <div class="max-w-xs break-words text-sm text-text-secondary">${request.shortDescription}</div>
                </th>
                <td>${request.type}</td>
                <td>${request.stage}</td>
                <td>${request.owner || i18n.getMessage('Unassigned')}</td>
                <td>${this._renderHealthBadge(request)}</td>
                <td class="whitespace-nowrap">${request.due}</td>
              </tr>`
            )}
          </tbody>
        </table>
      </div>
    `;
  }

  _renderCards(visible) {
    return html`
      <ul class="flex flex-col gap-3 sm:hidden">
        ${repeat(
          visible,
          request => request.sysId,
          request => html`<li class="rounded-box flex flex-col gap-2 border border-base-300 p-4">
            <div class="flex items-start justify-between gap-2">
              <span class="min-w-0 break-words text-xs text-text-secondary">${request.type}</span>
              ${this._renderHealthBadge(request)}
            </div>
            ${this._renderRecordLink(request, 'font-medium')}
            <p class="break-words text-sm text-text-secondary">${request.shortDescription}</p>
            <dl class="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-base-300 pt-2 text-sm">
              <dt class="text-text-secondary">${i18n.getMessage('Stage')}</dt>
              <dd class="break-words">${request.stage}</dd>
              <dt class="text-text-secondary">${i18n.getMessage('Owner')}</dt>
              <dd class="break-words">${request.owner || i18n.getMessage('Unassigned')}</dd>
              ${request.due
                ? html`<dt class="text-text-secondary">${i18n.getMessage('Due')}</dt>
                    <dd class="break-words">${request.due}</dd>`
                : nothing}
            </dl>
          </li>`
        )}
      </ul>
    `;
  }

  _renderPager(list) {
    const pages = Math.max(1, Math.ceil(list.total / PAGE_SIZE));
    if (pages <= 1) return nothing;
    const first = (list.page - 1) * PAGE_SIZE + 1;
    const last = Math.min(list.page * PAGE_SIZE, list.total);
    return html`
      <nav class="flex flex-wrap items-center justify-between gap-2" aria-label=${i18n.getMessage('Request pages')}>
        <span class="text-sm text-text-secondary">
          ${i18n.getMessage('Showing {0}-{1} of {2}', [first, last, list.total])}
        </span>
        <div class="flex gap-2">
          <button
            type="button"
            class="aiux-btn aiux-btn-sm min-h-11"
            ?disabled=${list.page <= 1 || this._loading}
            @click=${() => this._load(list.page - 1)}
          >
            ${i18n.getMessage('Previous')}
          </button>
          <button
            type="button"
            class="aiux-btn aiux-btn-sm min-h-11"
            ?disabled=${list.page >= pages || this._loading}
            @click=${() => this._load(list.page + 1)}
          >
            ${i18n.getMessage('Next')}
          </button>
        </div>
      </nav>
    `;
  }

  _renderList(list) {
    const requests = list?.requests || [];
    const filtered = Boolean(this._stage || this._owner || this._health);
    return html`
      <section class="flex flex-col gap-3" aria-labelledby="workspace-list" aria-busy=${this._loading ? 'true' : 'false'}>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="workspace-list" class="text-base font-semibold text-text-primary">
            ${i18n.getMessage('Requests')}
            <span class="aiux-badge aiux-badge-sm" role="status">${list?.total ?? 0}</span>
          </h2>
          ${filtered
            ? html`<button type="button" class="aiux-btn aiux-btn-ghost aiux-btn-sm min-h-11" @click=${this._clearFilters}>
                ${i18n.getMessage('Clear filters')}
              </button>`
            : nothing}
        </div>
        ${this._failed
          ? html`<div class="aiux-alert aiux-alert-error aiux-alert-soft" role="alert">
              <span>${i18n.getMessage('The requests could not be loaded. Try again.')}</span>
            </div>`
          : nothing}
        ${requests.length
          ? html`${this._renderTable(requests)}${this._renderCards(requests)}${this._renderPager(list)}`
          : html`<p class="text-sm text-text-secondary">
              ${filtered
                ? i18n.getMessage('No requests match these filters.')
                : i18n.getMessage('There are no open requests.')}
            </p>`}
      </section>
    `;
  }

  render() {
    const counts = this.loaderData?.counts;
    const list = this._list || this.loaderData?.list;
    return html`
      <div class="mx-auto flex max-w-6xl flex-col max-sm:-mx-4 max-sm:py-3 sm:p-4 lg:p-8">
        <div class="aiux-card border border-base-300 border-t-4 border-t-accent bg-base-100 shadow-sm max-sm:rounded-none max-sm:border-x-0 max-sm:shadow-none">
          <div class="aiux-card-body gap-6 max-sm:!px-4 max-sm:!pb-4 max-sm:!pt-5">
            <header class="flex flex-col gap-2">
              <h1 class="font-display break-words text-2xl font-semibold sm:text-3xl tracking-tight text-text-primary">
                ${i18n.getMessage('Legal workspace')}
              </h1>
              <p class="max-w-3xl text-sm text-text-secondary">
                ${i18n.getMessage('Open requests by stage, owner and deadline. Select a number to filter the list.')}
              </p>
            </header>
            ${counts
              ? html`${this._renderStages(counts)} ${this._renderHealth(counts)} ${this._renderOwners(counts)}`
              : nothing}
            ${this._renderList(list)}
          </div>
        </div>
      </div>
    `;
  }
}
