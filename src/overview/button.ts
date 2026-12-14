/// <reference lib="dom" />

export interface Feedback {
  id: string;
  state: 'busy' | 'success' | 'error';
  text: string;
}

export interface ComposerRepoInfo {
  repoName: string;
  branch: string;
  repoRoot: string;
}

export interface TickResult {
  intent: string;
  conversationId: string;
  projectHints: string[];
}

// Serialized into an isolated world in the desktop window. Only a trusted
// button click can queue an ID. The page supplies neither paths nor messages.
export function installButton() {
  const texts = {
    zh: {
      buttonTitle: '生成提交信息并本地提交本会话改动，共用文件按行拆分，不推送',
      openTitle: '打开完整 Git 面板',
      composerTitle: (repo: ComposerRepoInfo) =>
        `${repo.repoName} (${repo.branch}) · ${repo.repoRoot}\n点击打开 Git 会话管理面板`,
      composerAria: (repo: ComposerRepoInfo) =>
        `当前 Git 仓库 ${repo.repoName}，分支 ${repo.branch}，点击打开 Git 面板`,
      checking: '正在检查改动…',
      committing: '正在生成并提交…',
      otherBusy: '其他会话正在处理…',
      idle: '生成并提交本会话改动',
    },
    en: {
      buttonTitle: 'Generate a commit message and locally commit this session’s changes (shared files split by line, no push)',
      openTitle: 'Open full Git panel',
      composerTitle: (repo: ComposerRepoInfo) =>
        `${repo.repoName} (${repo.branch}) · ${repo.repoRoot}\nClick to open Git panel`,
      composerAria: (repo: ComposerRepoInfo) =>
        `Git repository ${repo.repoName}, branch ${repo.branch}. Click to open Git panel`,
      checking: 'Checking changes…',
      committing: 'Generating & committing…',
      otherBusy: 'Another session is running…',
      idle: 'Commit Session Changes',
    },
  };
  let activeLocale: 'zh' | 'en' = 'zh';
  const current = () => location.pathname.match(/^\/c\/([a-zA-Z0-9_-]{1,128})(?:\/|$)/)?.[1] || '';
  const openGitPanel = () => {
    const route = '/view/mcp-app%2Fagy-git_git%2Fopen_git_panel';
    const link = document.querySelector<HTMLAnchorElement>(`a[href="${route}"]`);
    if (link) link.click();
    else location.assign(route);
  };
  const makeIcon = (d: string, size: number, strokeWidth: string) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(svg.namespaceURI, 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', strokeWidth);
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    svg.append(p);
    return svg;
  };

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
  const icon = makeIcon('M1 8h3.5m7 0H15M11.5 8a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0', 16, '1.5');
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
  const expand = makeIcon('M7 3H3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V9M9 2h5v5M14 2 7 9', 16, '1.5');
  open.append(expand);
  open.onclick = event => {
    event.stopPropagation();
    if (!event.isTrusted) return;
    openGitPanel();
  };
  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;align-items:center;gap:6px';
  actions.append(button, open);
  const note = document.createElement('div');
  note.setAttribute('role', 'status');
  note.style.cssText = 'font-size:12px;line-height:1.5;overflow-wrap:anywhere;margin-top:6px';
  root.append(actions, note);

  const composerBadge = document.createElement('button');
  composerBadge.type = 'button';
  composerBadge.dataset.agyExtRoot = 'agy-git-composer';
  composerBadge.dataset.testid = 'agy-git-composer-badge';
  composerBadge.style.cssText = [
    'display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:260px;height:26px;padding:0 8px;margin-left:2px',
    'border-radius:7px;font:inherit;font-size:12px;font-weight:500;line-height:1;cursor:pointer;flex:0 1 auto',
    'color:var(--muted-foreground,currentColor);border:1px solid color-mix(in srgb,currentColor 11%,transparent)',
    'background:color-mix(in srgb,currentColor 5%,transparent);transition:background .12s,border-color .12s,color .12s',
  ].join(';');
  composerBadge.onmouseenter = () => {
    composerBadge.style.color = 'var(--foreground,currentColor)';
    composerBadge.style.background = 'color-mix(in srgb,currentColor 10%,transparent)';
    composerBadge.style.borderColor = 'color-mix(in srgb,currentColor 18%,transparent)';
  };
  composerBadge.onmouseleave = () => {
    composerBadge.style.color = 'var(--muted-foreground,currentColor)';
    composerBadge.style.background = 'color-mix(in srgb,currentColor 5%,transparent)';
    composerBadge.style.borderColor = 'color-mix(in srgb,currentColor 11%,transparent)';
  };
  const folderIcon = makeIcon(
    'M2 4.25c0-.69.56-1.25 1.25-1.25h3.1l1.4 1.5h5c.69 0 1.25.56 1.25 1.25v6c0 .69-.56 1.25-1.25 1.25h-9.5C2.56 13 2 12.44 2 11.75z',
    13,
    '1.45',
  );
  folderIcon.style.cssText = 'flex:none;opacity:.75';
  const repoLabel = document.createElement('span');
  repoLabel.dataset.agyGitPart = 'repo';
  repoLabel.style.cssText = 'min-width:0;max-width:112px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  const divider = document.createElement('span');
  divider.setAttribute('aria-hidden', 'true');
  divider.style.cssText = 'width:1px;height:11px;flex:none;background:color-mix(in srgb,currentColor 18%,transparent)';
  const branchIcon = makeIcon(
    'M5 4.75a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM5 14.25a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM11.5 6.25a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM5 4.75v6.5M11.5 6.25c0 2.75-2 3.75-6.5 3.75',
    13,
    '1.45',
  );
  branchIcon.style.cssText = 'flex:none;opacity:.75';
  const branchLabel = document.createElement('span');
  branchLabel.dataset.agyGitPart = 'branch';
  branchLabel.style.cssText = 'min-width:0;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  composerBadge.append(folderIcon, repoLabel, divider, branchIcon, branchLabel);
  composerBadge.onclick = event => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted) return;
    openGitPanel();
  };

  const excludedComposerAncestor =
    '[data-testid="side-question-tab-conversation"],[data-testid="agy-inline-edit-host"],[data-agy-editor-slot]';
  const findModelTrigger = (): HTMLElement | null => {
    const primary = document.querySelector<HTMLElement>(
      '[data-testid="conversation-view"] [data-testid="model-selector-trigger"]',
    );
    if (primary && !primary.closest(excludedComposerAncestor)) return primary;
    for (const candidate of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="model-selector-trigger"]'))) {
      if (!candidate.closest(excludedComposerAncestor)) return candidate;
    }
    return null;
  };
  const findModelFlexAnchor = (model: HTMLElement): HTMLElement | null => {
    const card = model.closest<HTMLElement>('.surface-composer-card,[data-testid="agent-input-box"]');
    let anchor: HTMLElement = model;
    let inlineFlexFallback: HTMLElement | null = null;
    for (let depth = 0; depth < 6 && anchor.parentElement && anchor.parentElement !== document.body; depth++) {
      const parent = anchor.parentElement;
      const style = getComputedStyle(parent);
      const horizontal = style.flexDirection !== 'column' && style.flexDirection !== 'column-reverse';
      if (style.display === 'flex' && horizontal) return anchor;
      if (!inlineFlexFallback && style.display === 'inline-flex' && horizontal) {
        inlineFlexFallback = anchor;
      }
      if (parent === card) break;
      anchor = parent;
    }
    return inlineFlexFallback ?? (model.parentElement ? model : null);
  };
  const collectProjectHints = (model: HTMLElement | null): string[] => {
    if (!model) return [];
    const card = model.closest<HTMLElement>('.surface-composer-card,[data-testid="agent-input-box"]');
    if (!card) return [];
    const hints: string[] = [];
    const seen = new Set<string>();
    const addText = (raw: string | null | undefined) => {
      const cleaned = (raw || '').replace(/\s+/g, ' ').trim();
      if (!cleaned || cleaned.length > 80 || seen.has(cleaned)) return;
      seen.add(cleaned);
      hints.push(cleaned);
    };
    const scanHeader = (el: Element | null) => {
      if (!el || el.hasAttribute('data-agy-powertools-root') || el.hasAttribute('data-agy-ext-root')) return;
      if (el.querySelector('[data-testid="user-input-step"],[data-testid="agent-response"],[data-testid="planner-response-text"]')) {
        return;
      }
      const buttons = el.querySelectorAll('button,[role="button"]');
      if (buttons.length === 0 || buttons.length > 10) return;
      for (const btn of Array.from(buttons)) {
        if (btn.closest('[data-agy-powertools-root],[data-agy-ext-root]')) continue;
        addText(btn.textContent);
        if (hints.length >= 8) return;
      }
    };
    const pane = card.closest<HTMLElement>('[data-testid="conversation-view"],[data-testid="chat-pane"],main,section') ||
      card.parentElement;
    if (pane) {
      for (const trigger of Array.from(pane.querySelectorAll('[data-testid="workspace-selector-trigger"]'))) {
        addText(trigger.textContent);
      }
    }
    let prev = card.previousElementSibling;
    for (let step = 0; step < 2 && prev && hints.length < 8; step++, prev = prev.previousElementSibling) {
      scanHeader(prev);
    }
    if (hints.length === 0 && card.parentElement?.previousElementSibling) {
      scanHeader(card.parentElement.previousElementSibling);
    }
    return hints.slice(0, 8);
  };
  const syncComposerBadge = (model: HTMLElement | null, repo?: ComposerRepoInfo | null) => {
    if (!model || !repo?.repoName || !repo?.branch) {
      composerBadge.remove();
      return;
    }
    const anchor = findModelFlexAnchor(model);
    const parent = anchor?.parentElement;
    if (!anchor || !parent) {
      composerBadge.remove();
      return;
    }
    const copy = texts[activeLocale];
    if (repoLabel.textContent !== repo.repoName) repoLabel.textContent = repo.repoName;
    if (branchLabel.textContent !== repo.branch) branchLabel.textContent = repo.branch;
    const tip = copy.composerTitle(repo);
    if (composerBadge.title !== tip) composerBadge.title = tip;
    const aria = copy.composerAria(repo);
    if (composerBadge.getAttribute('aria-label') !== aria) composerBadge.setAttribute('aria-label', aria);

    let after: Element = anchor;
    while (after.nextElementSibling?.hasAttribute('data-agy-powertools-root')) {
      after = after.nextElementSibling;
    }
    if (after.nextElementSibling !== composerBadge) {
      for (const stale of Array.from(document.querySelectorAll('[data-agy-ext-root="agy-git-composer"]'))) {
        if (stale !== composerBadge) stale.remove();
      }
      parent.insertBefore(composerBadge, after.nextSibling);
    }
  };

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

  function tick(feedback?: Feedback, locale?: 'zh' | 'en', repo?: ComposerRepoInfo | null): TickResult {
    clearTimeout(expiry);
    expiry = setTimeout(() => {
      root.remove();
      composerBadge.remove();
    }, 10000);
    activeLocale = locale === 'en' ? 'en' : 'zh';
    const copy = texts[activeLocale];
    if (button.title !== copy.buttonTitle) button.title = copy.buttonTitle;
    if (open.title !== copy.openTitle) {
      open.title = copy.openTitle;
      open.setAttribute('aria-label', copy.openTitle);
    }
    const id = current();
    const model = findModelTrigger();
    const projectHints = collectProjectHints(model);
    syncComposerBadge(model, repo);

    const inFlight = feedback?.state === 'busy';
    if (pendingId !== id || !inFlight) pendingId = '';
    const panel = id && document.querySelector<HTMLElement>('[data-testid="overview-panel"]');
    if (!panel) {
      root.remove();
      mountedId = queued = '';
      return { intent: '', conversationId: id, projectHints };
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
    return { intent, conversationId: id, projectHints };
  }
  return { tick, pending: () => pendingId === current() ? pendingId : '' };
}
