import {isServer} from 'lit';

// The shell only auto-collapses its rail at 340px; on a phone the open rail
// leaves the page too narrow, so collapse it from this width down.
export const PHONE_QUERY = '(max-width: 640px)';
const FIND_TRIES = 300;
const READY_ATTRIBUTE = 'data-legal-nav-ready';

async function findSidebar() {
  await customElements.whenDefined('aiux-nav-layout');
  for (let i = 0; i < FIND_TRIES; i++) {
    const layout = document.querySelector('aiux-nav-layout');
    const sidebar = layout?.renderRoot?.querySelector('aiux-nav-sidebar');
    if (sidebar) return sidebar;
    await new Promise(requestAnimationFrame);
  }
  return null;
}

function collapse(sidebar) {
  // The shell restores its saved rail state once its settings load, which can
  // reopen the rail; keep it collapsed until the user opens it themselves.
  const keepCollapsed = new MutationObserver(() => {
    if (!sidebar.collapsed) sidebar.collapsed = true;
  });
  const release = () => keepCollapsed.disconnect();
  sidebar.addEventListener('pointerdown', release, {once: true});
  sidebar.addEventListener('keydown', release, {once: true});
  keepCollapsed.observe(sidebar, {attributes: true, attributeFilter: ['collapsed']});
  sidebar.collapsed = true;
}

function markReady() {
  document.documentElement.setAttribute(READY_ATTRIBUTE, '');
}

export async function collapseNavOnPhones() {
  if (isServer) return;
  const phone = window.matchMedia(PHONE_QUERY);
  const sidebar = await findSidebar();
  if (!sidebar) {
    markReady();
    return;
  }
  if (phone.matches) {
    collapse(sidebar);
    await sidebar.updateComplete;
  }
  markReady();
  phone.addEventListener('change', e => {
    if (e.matches) collapse(sidebar);
  });
}
