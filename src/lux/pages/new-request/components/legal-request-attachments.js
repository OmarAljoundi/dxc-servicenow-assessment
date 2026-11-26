import {html, css, nothing} from 'lit';
import {customElement} from 'lit/decorators.js';
import {AIUXRecordElement, RecordAPIKey} from '@servicenow/aiux/aiux-components-record';
import {i18n} from '@servicenow/aiux/aiux-services';
import '@servicenow/aiux/aiux-components-attachment';
import {DRAFT_REQUEST_TYPES, SYS_ID_PATTERN} from '../../../utils/legal-request.js';


@customElement('x-2324809-legalux-legal-request-attachments')
export default class LegalRequestAttachments extends AIUXRecordElement {
  static requiredAPIs = [RecordAPIKey.Form];

  static styles = css`
    :host {
      display: block;
    }
  `;

  render() {
    const form = this._record?.apis?.form;
    const sysId = form?.sysId;
    if (!form || !SYS_ID_PATTERN.test(sysId || '')) return nothing;

    const table = form.table;
    const needsDraft = DRAFT_REQUEST_TYPES.includes(form.getValue('request_type'));
    return html`
      <section class="flex flex-col gap-2" aria-labelledby="legal-request-documents-heading">
        <h2 id="legal-request-documents-heading" class="text-base font-semibold text-text-primary">
          ${i18n.getMessage('Documents')}
        </h2>
        <p class="text-sm text-text-secondary">
          ${needsDraft
            ? i18n.getMessage('Attach the draft document. It is required for an NDA or a contract review.')
            : i18n.getMessage('Attach any supporting documents (optional).')}
        </p>
        <aiux-record-core-attachment
          table=${table}
          .sysId=${sysId}
          mode="compact"
          fileManagementHeader=${i18n.getMessage('Attachments')}
        ></aiux-record-core-attachment>
      </section>
    `;
  }
}
