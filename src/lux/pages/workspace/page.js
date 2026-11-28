import {html, css, nothing} from 'lit';
import {customElement, state} from 'lit/decorators.js';
import {repeat} from 'lit/directives/repeat.js';
import {AIUXElement, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {setDocumentTitle} from '../../utils/document-title.js';
import {
  REQUEST_STATE,
  WORKSPACE_STAGES,
  platformRecordPath
} from '../../utils/legal-request.js';
import {fetchWorkspace, HEALTH} from './workspace-data.js';

const {title, global, acl} = decorators;

const UNASSIGNED = 'unassigned';
const HEALTH_ORDER = [HEALTH.LATE, HEALTH.AT_RISK, HEALTH.ON_TRACK, HEALTH.PAUSED];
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
    const requests = await fetchWorkspace().catch(() => []);
    const origin = ctx?.protocol && ctx?.hostname ? `${ctx.protocol}://${ctx.hostname}` : '';
    return {requests, origin};
  }

  @state() _stage = '';
  @state() _owner = '';
  @state() _health = '';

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
  }

  _clearFilters = () => {
    this._stage = '';
    this._owner = '';
    this._health = '';
  };

  _owners(requests) {
    const owners = new Map();
    let unassigned = 0;
    requests.forEach(request => {
      if (!request.ownerId) {
        unassigned += 1;
        return;
      }
      const owner = owners.get(request.ownerId) || {id: request.ownerId, name: request.owner, count: 0};
      owner.count += 1;
      owners.set(request.ownerId, owner);
    });
    const collator = new Intl.Collator(undefined, {sensitivity: 'base'});
    const sorted = [...owners.values()].sort((a, b) => b.count - a.count || collator.compare(a.name, b.name));
    return [{id: UNASSIGNED, name: i18n.getMessage('Unassigned'), count: unassigned}, ...sorted];
  }

  _visible(requests) {
    return requests.filter(
      request =>
        (!this._stage || request.stageValue === this._stage) &&
        (!this._health || request.health === this._health) &&
        (!this._owner || (this._owner === UNASSIGNED ? !request.ownerId : request.ownerId === this._owner))
    );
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

  _renderStages(requests) {
    return html`
      <section class="flex flex-col gap-3" aria-labelledby="workspace-stages">
        <h2 id="workspace-stages" class="text-base font-semibold text-text-primary">
          ${i18n.getMessage('Work by stage')}
        </h2>
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          ${WORKSPACE_STAGES.map(value =>
            this._renderTile(
              '_stage',
              value,
              this._stageLabel(value),
              requests.filter(request => request.stageValue === value).length
            )
          )}
        </div>
      </section>
    `;
  }

  _renderHealth(requests) {
    return html`
      <section class="flex flex-col gap-3" aria-labelledby="workspace-health">
        <h2 id="workspace-health" class="text-base font-semibold text-text-primary">
          ${i18n.getMessage('Deadline health')}
        </h2>
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
          ${HEALTH_ORDER.map(value =>
            this._renderTile(
              '_health',
              value,
              this._healthLabel(value),
              requests.filter(request => request.health === value).length,
              HEALTH_COUNT[value]
            )
          )}
        </div>
      </section>
    `;
  }

  _renderOwners(requests) {
    return html`
      <section class="flex flex-col gap-3" aria-labelledby="workspace-owners">
        <h2 id="workspace-owners" class="text-base font-semibold text-text-primary">
          ${i18n.getMessage('Who is working on what')}
        </h2>
        <ul class="flex flex-wrap gap-2">
          ${repeat(
            this._owners(requests),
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
                  <span class="break-words font-normal">${owner.name}</span>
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

  _renderList(requests) {
    const visible = this._visible(requests);
    const filtered = Boolean(this._stage || this._owner || this._health);
    return html`
      <section class="flex flex-col gap-3" aria-labelledby="workspace-list">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="workspace-list" class="text-base font-semibold text-text-primary">
            ${i18n.getMessage('Requests')}
            <span class="aiux-badge aiux-badge-sm" role="status">
              ${i18n.getMessage('{0} of {1}', [visible.length, requests.length])}
            </span>
          </h2>
          ${filtered
            ? html`<button type="button" class="aiux-btn aiux-btn-ghost aiux-btn-sm min-h-11" @click=${this._clearFilters}>
                ${i18n.getMessage('Clear filters')}
              </button>`
            : nothing}
        </div>
        ${visible.length
          ? html`${this._renderTable(visible)}${this._renderCards(visible)}`
          : html`<p class="text-sm text-text-secondary">
              ${filtered
                ? i18n.getMessage('No requests match these filters.')
                : i18n.getMessage('There are no open requests.')}
            </p>`}
      </section>
    `;
  }

  render() {
    const requests = this.loaderData?.requests || [];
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
            ${this._renderStages(requests)} ${this._renderHealth(requests)} ${this._renderOwners(requests)}
            ${this._renderList(requests)}
          </div>
        </div>
      </div>
    `;
  }
}
