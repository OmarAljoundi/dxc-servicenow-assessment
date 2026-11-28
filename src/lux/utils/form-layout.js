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
