import {html, css} from 'lit';
import {customElement} from 'lit/decorators.js';
import {AIUXElement, decorators, userContext} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {isLegalTeamMember} from '../../utils/legal-team.js';

const {title, global} = decorators;

@customElement('x-2324809-legalux-home-page')
@title('Legal Service Portal')
@global(false)
export default class HomePage extends AIUXElement {
  static contexts = [userContext];

  static styles = css`
    :host {
      display: block;
    }
  `;

  static async loader(ctx) {
    return {basePath: ctx?.basePath || ''};
  }

  firstUpdated() {
    const target = isLegalTeamMember(userContext.get()) ? '/workspace' : '/my-requests';
    window.location.replace(`${this.loaderData?.basePath || ''}${target}`);
  }

  render() {
    return html`<p class="sr-only" role="status">${i18n.getMessage('Loading')}</p>`;
  }
}
