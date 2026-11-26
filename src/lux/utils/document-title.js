import {isServer} from 'lit';

export function setDocumentTitle(title) {
  if (isServer || !title) return;
  document.title = title;
}
