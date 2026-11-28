import {customElement} from 'lit/decorators.js';
import {AIUXListConnected} from '@servicenow/aiux/aiux-components-list';

@customElement('x-2324809-legalux-request-list')
export class RequestList extends AIUXListConnected {
  get actionConfig() {
    return {...super.actionConfig, cellMenuActions: undefined};
  }
}
