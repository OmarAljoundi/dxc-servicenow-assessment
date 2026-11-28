import {html} from 'lit';
import {i18n} from '@servicenow/aiux/aiux-services';
import {navigate} from '@servicenow/aiux/aiux-client';

const HOME_PATH = '/my-requests';

function goHome(event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  event.preventDefault();
  navigate(HOME_PATH);
}

export function renderBreadcrumb(basePath, current) {
  return html`
    <nav class="aiux-breadcrumbs py-0 text-sm text-text-secondary" aria-label=${i18n.getMessage('Breadcrumb')}>
      <ol>
        <li>
          ${current
            ? html`<a class="aiux-link aiux-link-hover" href="${basePath || ''}${HOME_PATH}" @click=${goHome}>
                ${i18n.getMessage('My requests')}
              </a>`
            : html`<span aria-current="page">${i18n.getMessage('My requests')}</span>`}
        </li>
        ${current ? html`<li><span aria-current="page">${current}</span></li>` : ''}
      </ol>
    </nav>
  `;
}
