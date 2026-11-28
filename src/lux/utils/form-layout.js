import {isServer} from 'lit';

export async function useDesktopFormLayout(root) {
  if (isServer || !root) return;
  await customElements.whenDefined('aiux-record-form');
  const forms = [...root.querySelectorAll('aiux-record-form')];
  forms.forEach(form => {
    const controller = form._responsiveLayout;
    if (!controller) return;
    controller._resolveLayoutType = () => 'desktop';
    controller._updateLayoutType?.();
    form.requestUpdate();
  });
  await Promise.all(forms.map(form => form.updateComplete));
}

const COMPOSE_TAG = 'aiux-record-activity-compose';
const COMPOSE_WAIT_FRAMES = 90;

async function findCompose(form) {
  for (let i = 0; i < COMPOSE_WAIT_FRAMES; i++) {
    const compose = form.renderRoot?.querySelector(COMPOSE_TAG);
    if (compose) return compose;
    await new Promise(requestAnimationFrame);
  }
  return null;
}

export async function showOnlyJournalComposeTabs(root) {
  if (isServer || !root) return;
  await customElements.whenDefined('aiux-record-form');
  await Promise.all(
    [...root.querySelectorAll('aiux-record-form')].map(async form => {
      await form.updateComplete;
      const compose = await findCompose(form);
      if (!compose) return;
      await compose.updateComplete;
      compose.onlyJournals = true;
      await compose.updateComplete;
    })
  );
}
