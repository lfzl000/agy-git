/// <reference lib="dom" />

export interface Feedback {
  id: string;
  state: 'busy' | 'success' | 'error';
  text: string;
}

// Serialized into an isolated world in the desktop window. Only a trusted
// button click can queue an ID. The page supplies neither paths nor messages.
export function installButton() {
  const texts = {
    zh: {
      buttonTitle: '生成提交信息并本地提交本会话改动，共用文件按行拆分，不推送',
      openTitle: '打开完整 Git 面板',
      checking: '正在检查改动…',
      committing: '正在生成并提交…',
      otherBusy: '其他会话正在处理…',
      idle: '生成并提交本会话改动',
    },
    en: {
      buttonTitle: 'Generate a commit message and locally commit this session’s changes (shared files split by line, no push)',
      openTitle: 'Open full Git panel',
      checking: 'Checking changes…',
      committing: 'Generating & committing…',
      otherBusy: 'Another session is running…',
      idle: 'Commit Session Changes',
    },
  };
  let activeLocale: 'zh' | 'en' = 'zh';
  const current = () => location.pathname.match(/^\/c\/([a-zA-Z0-9_-]{1,128})(?:\/|$)/)?.[1] || '';
  const root = document.createElement('div');
  root.dataset.agyExtRoot = 'agy-git';
  root.style.cssText = 'padding:9px 11px 10px;border-top:1px solid color-mix(in srgb,currentColor 9%,transparent);flex:none';
  const button = document.createElement('button');
  button.type = 'button';
  button.title = texts.zh.buttonTitle;
  button.dataset.testid = 'agy-git-quick-commit';
  button.style.cssText = [
    'display:flex;align-items:center;justify-content:center;gap:6px;flex:1;min-width:0;min-height:32px',
    'border-radius:7px;font:inherit;font-size:13px;font-weight:500;cursor:pointer',
    'color:var(--primary,currentColor);border:1px solid color-mix(in srgb,currentColor 18%,transparent)',
    'background:color-mix(in srgb,currentColor 7%,transparent)',
  ].join(';');
  button.onmouseenter = () => { button.style.background = 'color-mix(in srgb,currentColor 13%,transparent)'; };
  button.onmouseleave = () => { button.style.background = 'color-mix(in srgb,currentColor 7%,transparent)'; };
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 16 16');
  icon.setAttribute('width', '16');
  icon.setAttribute('height', '16');
  icon.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(icon.namespaceURI, 'path');
  path.setAttribute('d', 'M1 8h3.5m7 0H15M11.5 8a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.5');
  icon.append(path);
  const label = document.createElement('span');
  button.append(icon, label);
  const open = document.createElement('button');
  open.type = 'button';
  open.title = texts.zh.openTitle;
  open.setAttribute('aria-label', open.title);
  open.dataset.testid = 'agy-git-open-panel';
  open.style.cssText = 'display:grid;place-items:center;width:28px;height:30px;border-radius:6px;opacity:.55;cursor:pointer;color:inherit';
  open.onmouseenter = () => { open.style.opacity = '1'; };
  open.onmouseleave = () => { open.style.opacity = '.55'; };
  const expand = icon.cloneNode(true) as SVGSVGElement;
  expand.querySelector('path')!.setAttribute('d', 'M7 3H3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V9M9 2h5v5M14 2 7 9');
  open.append(expand);
  open.onclick = event => {
    event.stopPropagation();
    if (!event.isTrusted) return;
    const route = '/view/mcp-app%2Fagy-git_git%2Fopen_git_panel';
    const link = document.querySelector<HTMLAnchorElement>(`a[href="${route}"]`);
    if (link) link.click();
    else location.assign(route);
  };
  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;align-items:center;gap:6px';
  actions.append(button, open);
  const note = document.createElement('div');
  note.setAttribute('role', 'status');
  note.style.cssText = 'font-size:12px;line-height:1.5;overflow-wrap:anywhere;margin-top:6px';
  root.append(actions, note);

  let queued = '';
  let mountedId = '';
  let pendingId = '';
  let expiry: ReturnType<typeof setTimeout>;
  button.onclick = event => {
    event.stopPropagation();
    if (!event.isTrusted || !button.isConnected || button.disabled || !mountedId || mountedId !== current()) return;
    queued = mountedId;
    button.disabled = true;
    label.textContent = texts[activeLocale].checking;
    note.hidden = true;
  };

  function tick(feedback?: Feedback, locale?: 'zh' | 'en') {
    clearTimeout(expiry);
    expiry = setTimeout(() => root.remove(), 10000);
    activeLocale = locale === 'en' ? 'en' : 'zh';
    const copy = texts[activeLocale];
    if (button.title !== copy.buttonTitle) button.title = copy.buttonTitle;
    if (open.title !== copy.openTitle) {
      open.title = copy.openTitle;
      open.setAttribute('aria-label', copy.openTitle);
    }
    const id = current();
    const inFlight = feedback?.state === 'busy';
    if (pendingId !== id || !inFlight) pendingId = '';
    const panel = id && document.querySelector<HTMLElement>('[data-testid="overview-panel"]');
    if (!panel) {
      root.remove();
      mountedId = queued = '';
      return '';
    }
    // Share the native scrolling body with task progress, including when
    // Powertools is absent or mounts after the first render.
    const host = Array.from(panel.children).find(child =>
      /^(auto|scroll|overlay)$/.test(getComputedStyle(child).overflowY)) ?? panel;
    if (host.lastElementChild !== root) {
      panel.querySelector('[data-agy-ext-root="agy-git"]')?.remove();
      host.append(root);
    }
    mountedId = id;
    const intent = queued === id && !inFlight ? queued : '';
    if (intent) pendingId = intent;
    queued = '';
    const info = feedback?.id === id ? feedback : undefined;
    const busy = !!intent || inFlight;
    const title = intent ? copy.checking : inFlight
      ? (info ? copy.committing : copy.otherBusy)
      : copy.idle;
    if (label.textContent !== title) label.textContent = title;
    if (button.disabled !== busy) button.disabled = busy;
    button.style.cursor = busy ? 'progress' : 'pointer';
    const text = intent ? '' : info?.text ?? '';
    if (note.textContent !== text) note.textContent = text;
    if (note.hidden !== !text) note.hidden = !text;
    note.style.color = info?.state === 'error' ? 'var(--error, currentColor)' : 'var(--muted-foreground, currentColor)';
    return intent;
  }
  return { tick, pending: () => pendingId === current() ? pendingId : '' };
}
