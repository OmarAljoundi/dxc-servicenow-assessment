// TEMPORARY smoke test widget for the Legal Lux UI. Remove after testing.
import {html, css} from 'lit';
import {customElement} from 'lit/decorators.js';
import {
  AIUXWidgetElement,
  decorators
} from '@servicenow/aiux/aiux-components-core';
const {name, description, bestFor, chatCompatible, category, server, discoverable} =
  decorators;

@customElement('legal-smoke-test')
@name('Legal smoke test')
@description('Temporary test: server script, create blocked by rule, work note.')
@bestFor('Testing only.')
@chatCompatible(false)
@category('custom')
@server('./server-script.js')
@discoverable(false)
export default class LegalSmokeTest extends AIUXWidgetElement {
  static properties = {
    _result: {type: Object, state: true},
    _busy: {type: Boolean, state: true}
  };

  static styles = css`
    :host {
      display: block;
    }
  `;

  async _run(action) {
    this._busy = true;
    try {
      this._result = await this.server.get({action});
    } catch (e) {
      this._result = {clientError: String(e && e.message ? e.message : e)};
    }
    this._busy = false;
  }

  render() {
    const d = this.data || {};
    return html`
      <div class="flex flex-col gap-4 p-6">
        <h2 class="text-xl font-bold">Legal smoke test</h2>
        <div>
          <strong>A. Read (from server script on load)</strong>
          <div>User: ${d.user ?? '(none)'}</div>
          <div>Server time: ${d.serverTime ?? '(none)'}</div>
          <div>Legal Requests I can see: ${d.requestCount ?? '(none)'}</div>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-primary" ?disabled=${this._busy}
            @click=${() => this._run('createNda')}>
            B. Try NDA with no draft
          </button>
          <button class="btn" ?disabled=${this._busy}
            @click=${() => this._run('addWorkNote')}>
            C. Add work note to LGL0001047
          </button>
        </div>
        <pre class="text-xs whitespace-pre-wrap">${this._result
          ? JSON.stringify(this._result, null, 2)
          : 'No action run yet.'}</pre>
      </div>
    `;
  }
}
