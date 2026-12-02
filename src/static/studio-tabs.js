export function attachStudioTabs(studio, onSelect = () => {}) {
  const bar = studio.querySelector('[data-studio-tab-bar]');
  const tabs = [...bar.querySelectorAll('[data-studio-tab]:not([hidden])')];
  const panels = [...studio.querySelectorAll('[data-studio-panel]')];
  const initial = tabs[0];
  const keys = tabs.map((tab, index) => {
    const key = String(index + 1);
    tab.querySelector('kbd').textContent = key;
    return key;
  });
  const helpKeys = studio.querySelector('[data-studio-tab-keys]');
  if (helpKeys) {
    helpKeys.textContent = keys.join(' / ');
    studio.querySelector('[data-studio-tab-names]').textContent =
      tabs.map(tab => tab.querySelector('.studio-tab-long').textContent).join(' / ');
  }

  function select(tab, navigate = false, focus = false) {
    const name = tab.dataset.studioTab;
    const panelId = tab.getAttribute('aria-controls');
    for (const item of tabs) {
      item.setAttribute('aria-selected', String(item === tab));
      item.tabIndex = item === tab ? 0 : -1;
    }
    for (const panel of panels) {
      panel.hidden = panel.id !== panelId;
      if (!panel.hidden) panel.setAttribute('aria-labelledby', tab.id);
    }
    if (navigate) {
      const hash = tab === initial ? '' : '#' + name;
      if (location.hash !== hash) history.pushState(null, '', location.pathname + location.search + hash);
    }
    if (focus) tab.focus();
    studio.dataset.studioActive = name;
    onSelect(name);
  }

  function fromAddress() {
    const name = location.hash.slice(1);
    const target = document.getElementById(name);
    const panel = target?.closest('[data-studio-panel]');
    select(tabs.find(tab => tab.dataset.studioTab === name)
      ?? tabs.find(tab => panel?.id === tab.getAttribute('aria-controls')) ?? initial);
    if (panel && target !== panel) target.scrollIntoView({ block: 'start' });
  }

  tabs.forEach(tab => tab.addEventListener('click', () => select(tab, true)));
  bar.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index === -1 || event.altKey || event.ctrlKey || event.metaKey) return;
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(tabs[next], true, true);
  });
  studio.addEventListener('song-key', ({ detail: event }) => {
    if (event.defaultPrevented) return;
    const tab = tabs[keys.indexOf(event.key)];
    if (!tab) return;
    event.preventDefault();
    if (!event.repeat) select(tab, true, true);
  });
  window.addEventListener('hashchange', fromAddress);
  bar.hidden = false;
  fromAddress();
  return select;
}
