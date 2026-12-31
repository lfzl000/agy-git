// src/overview/desktop.ts
import fs12 from "node:fs/promises";
import os8 from "node:os";
import path11 from "node:path";
import { setTimeout as delay } from "node:timers/promises";

// src/overview/button.ts
function installButton() {
  const texts = {
    zh: {
      buttonTitle: "\u751F\u6210\u63D0\u4EA4\u4FE1\u606F\u5E76\u672C\u5730\u63D0\u4EA4\u672C\u4F1A\u8BDD\u6539\u52A8\uFF0C\u5171\u7528\u6587\u4EF6\u6309\u884C\u62C6\u5206\uFF0C\u4E0D\u63A8\u9001",
      commitAllTitle: "\u751F\u6210\u63D0\u4EA4\u4FE1\u606F\u5E76\u672C\u5730\u63D0\u4EA4\u5F53\u524D\u4ED3\u5E93\u6240\u6709\u4FEE\u6539\uFF08\u542B\u5176\u4ED6\u4F1A\u8BDD\u4E0E\u672A\u5F52\u5C5E\u6539\u52A8\uFF09\uFF0C\u4E0D\u63A8\u9001",
      pushTitle: "\u63A8\u9001\u5F53\u524D\u5206\u652F\u5230\u8FDC\u7AEF\uFF08\u9996\u6B21\u63A8\u9001\u81EA\u52A8\u5EFA\u7ACB\u4E0A\u6E38\uFF09",
      openTitle: "\u6253\u5F00\u5B8C\u6574 Git \u9762\u677F",
      composerTitle: (repo) => `${repo.repoName} (${repo.branch}) \xB7 ${repo.repoRoot}
\u70B9\u51FB\u6253\u5F00 Git \u4F1A\u8BDD\u7BA1\u7406\u9762\u677F`,
      composerAria: (repo) => `\u5F53\u524D Git \u4ED3\u5E93 ${repo.repoName}\uFF0C\u5206\u652F ${repo.branch}\uFF0C\u70B9\u51FB\u6253\u5F00 Git \u9762\u677F`,
      checking: "\u6B63\u5728\u68C0\u67E5\u6539\u52A8\u2026",
      committing: "\u6B63\u5728\u751F\u6210\u5E76\u63D0\u4EA4\u2026",
      committingAll: "\u6B63\u5728\u63D0\u4EA4\u6240\u6709\u4FEE\u6539\u2026",
      otherBusy: "\u5176\u4ED6\u4F1A\u8BDD\u6B63\u5728\u5904\u7406\u2026",
      idle: "\u751F\u6210\u5E76\u63D0\u4EA4\u672C\u4F1A\u8BDD\u6539\u52A8",
      commitAllIdle: "\u63D0\u4EA4\u6240\u6709\u4FEE\u6539",
      pushIdle: "\u63A8\u9001",
      pushing: "\u63A8\u9001\u4E2D\u2026"
    },
    en: {
      buttonTitle: "Generate a commit message and locally commit this session\u2019s changes (shared files split by line, no push)",
      commitAllTitle: "Generate a commit message and locally commit all changes in this repository (including other sessions and unassigned changes), no push",
      pushTitle: "Push the current branch to remote (sets upstream on first push)",
      openTitle: "Open full Git panel",
      composerTitle: (repo) => `${repo.repoName} (${repo.branch}) \xB7 ${repo.repoRoot}
Click to open Git panel`,
      composerAria: (repo) => `Git repository ${repo.repoName}, branch ${repo.branch}. Click to open Git panel`,
      checking: "Checking changes\u2026",
      committing: "Generating & committing\u2026",
      committingAll: "Committing all\u2026",
      otherBusy: "Another session is running\u2026",
      idle: "Commit Session Changes",
      commitAllIdle: "Commit All Changes",
      pushIdle: "Push",
      pushing: "Pushing\u2026"
    }
  };
  let activeLocale = "zh";
  const current = () => location.pathname.match(/^\/c\/([a-zA-Z0-9_-]{1,128})(?:\/|$)/)?.[1] || "";
  const openGitPanel = () => {
    const route = "/view/mcp-app%2Fagy-git_git%2Fopen_git_panel";
    const link = document.querySelector(`a[href="${route}"]`);
    if (link) link.click();
    else location.assign(route);
  };
  const makeIcon = (d, size, strokeWidth) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(svg.namespaceURI, "path");
    p.setAttribute("d", d);
    p.setAttribute("fill", "none");
    p.setAttribute("stroke", "currentColor");
    p.setAttribute("stroke-width", strokeWidth);
    p.setAttribute("stroke-linecap", "round");
    p.setAttribute("stroke-linejoin", "round");
    svg.append(p);
    return svg;
  };
  const root = document.createElement("div");
  root.dataset.agyExtRoot = "agy-git";
  root.style.cssText = "padding:9px 11px 10px;border-top:1px solid color-mix(in srgb,currentColor 9%,transparent);flex:none";
  const actions = document.createElement("div");
  actions.setAttribute("role", "group");
  actions.style.cssText = [
    "display:flex;align-items:stretch;min-height:32px;border-radius:8px;overflow:hidden",
    "color:var(--primary,currentColor)",
    "border:1px solid color-mix(in srgb,currentColor 20%,transparent)",
    "background:color-mix(in srgb,currentColor 6%,transparent)"
  ].join(";");
  const segmentBase = [
    "display:flex;align-items:center;justify-content:center;border:none;border-radius:0;background:transparent",
    "color:inherit;font:inherit;font-size:13px;font-weight:500;cursor:pointer;transition:background .12s,opacity .12s"
  ].join(";");
  const segmentDivider = "border-left:1px solid color-mix(in srgb,currentColor 16%,transparent)";
  const button = document.createElement("button");
  button.type = "button";
  button.title = texts.zh.buttonTitle;
  button.dataset.testid = "agy-git-quick-commit";
  button.style.cssText = [segmentBase, "gap:6px;flex:1;min-width:0;padding:0 10px"].join(";");
  button.onmouseenter = () => {
    if (!button.disabled) button.style.background = "color-mix(in srgb,currentColor 10%,transparent)";
  };
  button.onmouseleave = () => {
    button.style.background = "transparent";
  };
  const icon = makeIcon("M1 8h3.5m7 0H15M11.5 8a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0", 15, "1.5");
  icon.style.cssText = "flex:none";
  const label = document.createElement("span");
  label.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
  button.append(icon, label);
  const pushButton = document.createElement("button");
  pushButton.type = "button";
  pushButton.title = texts.zh.pushTitle;
  pushButton.dataset.testid = "agy-git-quick-push";
  pushButton.style.cssText = [segmentBase, segmentDivider, "gap:4px;flex:none;padding:0 10px;white-space:nowrap"].join(";");
  let pushHighlighted = false;
  const applyPushTone = (hovered) => {
    pushButton.style.background = pushHighlighted ? hovered ? "color-mix(in srgb,currentColor 17%,transparent)" : "color-mix(in srgb,currentColor 11%,transparent)" : hovered ? "color-mix(in srgb,currentColor 10%,transparent)" : "transparent";
  };
  pushButton.onmouseenter = () => {
    if (!pushButton.disabled) applyPushTone(true);
  };
  pushButton.onmouseleave = () => {
    applyPushTone(false);
  };
  const pushIcon = makeIcon("M8 12.75V3.25M4.5 6.75 8 3.25l3.5 3.5", 15, "1.5");
  pushIcon.style.cssText = "flex:none";
  const pushLabel = document.createElement("span");
  pushButton.append(pushIcon, pushLabel);
  const open = document.createElement("button");
  open.type = "button";
  open.title = texts.zh.openTitle;
  open.setAttribute("aria-label", open.title);
  open.dataset.testid = "agy-git-open-panel";
  open.style.cssText = [segmentBase, segmentDivider, "flex:none;width:32px;padding:0;opacity:.85"].join(";");
  open.onmouseenter = () => {
    open.style.background = "color-mix(in srgb,currentColor 10%,transparent)";
    open.style.opacity = "1";
  };
  open.onmouseleave = () => {
    open.style.background = "transparent";
    open.style.opacity = ".85";
  };
  const expand = makeIcon("M7 3H3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V9M9 2h5v5M14 2 7 9", 15, "1.5");
  expand.style.cssText = "flex:none";
  open.append(expand);
  open.onclick = (event) => {
    event.stopPropagation();
    if (!event.isTrusted) return;
    openGitPanel();
  };
  actions.append(button, pushButton, open);
  const commitAllButton = document.createElement("button");
  commitAllButton.type = "button";
  commitAllButton.title = texts.zh.commitAllTitle;
  commitAllButton.dataset.testid = "agy-git-quick-commit-all";
  commitAllButton.style.cssText = [
    "display:flex;align-items:center;justify-content:center;gap:6px;width:100%;min-height:30px;padding:0 10px;margin-top:6px",
    "border-radius:8px;font:inherit;font-size:13px;font-weight:500;cursor:pointer",
    "color:var(--muted-foreground,currentColor);border:1px solid color-mix(in srgb,currentColor 14%,transparent)",
    "background:color-mix(in srgb,currentColor 3%,transparent);transition:background .12s,border-color .12s,color .12s,opacity .12s"
  ].join(";");
  commitAllButton.onmouseenter = () => {
    if (commitAllButton.disabled) return;
    commitAllButton.style.color = "var(--foreground,currentColor)";
    commitAllButton.style.background = "color-mix(in srgb,currentColor 8%,transparent)";
    commitAllButton.style.borderColor = "color-mix(in srgb,currentColor 20%,transparent)";
  };
  commitAllButton.onmouseleave = () => {
    commitAllButton.style.color = "var(--muted-foreground,currentColor)";
    commitAllButton.style.background = "color-mix(in srgb,currentColor 3%,transparent)";
    commitAllButton.style.borderColor = "color-mix(in srgb,currentColor 14%,transparent)";
  };
  const commitAllIcon = makeIcon("M1.75 8.75 4.75 11.75 10.75 4.75M7.25 11.75 14.25 4.75", 15, "1.5");
  commitAllIcon.style.cssText = "flex:none";
  const commitAllLabel = document.createElement("span");
  commitAllLabel.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
  commitAllButton.append(commitAllIcon, commitAllLabel);
  const note = document.createElement("div");
  note.setAttribute("role", "status");
  note.style.cssText = "font-size:12px;line-height:1.5;overflow-wrap:anywhere;margin-top:6px";
  root.append(actions, commitAllButton, note);
  const composerBadge = document.createElement("button");
  composerBadge.type = "button";
  composerBadge.dataset.agyExtRoot = "agy-git-composer";
  composerBadge.dataset.testid = "agy-git-composer-badge";
  composerBadge.style.cssText = [
    "display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:260px;height:26px;padding:0 8px;margin-left:2px",
    "border-radius:7px;font:inherit;font-size:12px;font-weight:500;line-height:1;cursor:pointer;flex:0 1 auto",
    "color:var(--muted-foreground,currentColor);border:1px solid color-mix(in srgb,currentColor 11%,transparent)",
    "background:color-mix(in srgb,currentColor 5%,transparent);transition:background .12s,border-color .12s,color .12s"
  ].join(";");
  composerBadge.onmouseenter = () => {
    composerBadge.style.color = "var(--foreground,currentColor)";
    composerBadge.style.background = "color-mix(in srgb,currentColor 10%,transparent)";
    composerBadge.style.borderColor = "color-mix(in srgb,currentColor 18%,transparent)";
  };
  composerBadge.onmouseleave = () => {
    composerBadge.style.color = "var(--muted-foreground,currentColor)";
    composerBadge.style.background = "color-mix(in srgb,currentColor 5%,transparent)";
    composerBadge.style.borderColor = "color-mix(in srgb,currentColor 11%,transparent)";
  };
  const folderIcon = makeIcon(
    "M2 4.25c0-.69.56-1.25 1.25-1.25h3.1l1.4 1.5h5c.69 0 1.25.56 1.25 1.25v6c0 .69-.56 1.25-1.25 1.25h-9.5C2.56 13 2 12.44 2 11.75z",
    13,
    "1.45"
  );
  folderIcon.style.cssText = "flex:none;opacity:.75";
  const repoLabel = document.createElement("span");
  repoLabel.dataset.agyGitPart = "repo";
  repoLabel.style.cssText = "min-width:0;max-width:112px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
  const divider = document.createElement("span");
  divider.setAttribute("aria-hidden", "true");
  divider.style.cssText = "width:1px;height:11px;flex:none;background:color-mix(in srgb,currentColor 18%,transparent)";
  const branchIcon = makeIcon(
    "M5 4.75a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM5 14.25a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM11.5 6.25a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM5 4.75v6.5M11.5 6.25c0 2.75-2 3.75-6.5 3.75",
    13,
    "1.45"
  );
  branchIcon.style.cssText = "flex:none;opacity:.75";
  const branchLabel = document.createElement("span");
  branchLabel.dataset.agyGitPart = "branch";
  branchLabel.style.cssText = "min-width:0;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
  composerBadge.append(folderIcon, repoLabel, divider, branchIcon, branchLabel);
  composerBadge.onclick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted) return;
    openGitPanel();
  };
  const excludedComposerAncestor = '[data-testid="side-question-tab-conversation"],[data-testid="agy-inline-edit-host"],[data-agy-editor-slot]';
  const findModelTrigger = () => {
    const primary = document.querySelector(
      '[data-testid="conversation-view"] [data-testid="model-selector-trigger"]'
    );
    if (primary && !primary.closest(excludedComposerAncestor)) return primary;
    for (const candidate of Array.from(document.querySelectorAll('[data-testid="model-selector-trigger"]'))) {
      if (!candidate.closest(excludedComposerAncestor)) return candidate;
    }
    return null;
  };
  const findModelFlexAnchor = (model) => {
    const card = model.closest('.surface-composer-card,[data-testid="agent-input-box"]');
    let anchor = model;
    let inlineFlexFallback = null;
    for (let depth = 0; depth < 6 && anchor.parentElement && anchor.parentElement !== document.body; depth++) {
      const parent = anchor.parentElement;
      const style = getComputedStyle(parent);
      const horizontal = style.flexDirection !== "column" && style.flexDirection !== "column-reverse";
      if (style.display === "flex" && horizontal) return anchor;
      if (!inlineFlexFallback && style.display === "inline-flex" && horizontal) {
        inlineFlexFallback = anchor;
      }
      if (parent === card) break;
      anchor = parent;
    }
    return inlineFlexFallback ?? (model.parentElement ? model : null);
  };
  const collectProjectHints = (model) => {
    if (!model) return [];
    const card = model.closest('.surface-composer-card,[data-testid="agent-input-box"]');
    if (!card) return [];
    const hints = [];
    const seen = /* @__PURE__ */ new Set();
    const addText = (raw) => {
      const cleaned = (raw || "").replace(/\s+/g, " ").trim();
      if (!cleaned || cleaned.length > 80 || seen.has(cleaned)) return;
      seen.add(cleaned);
      hints.push(cleaned);
    };
    const scanHeader = (el) => {
      if (!el || el.hasAttribute("data-agy-powertools-root") || el.hasAttribute("data-agy-ext-root")) return;
      if (el.querySelector('[data-testid="user-input-step"],[data-testid="agent-response"],[data-testid="planner-response-text"]')) {
        return;
      }
      const buttons = el.querySelectorAll('button,[role="button"]');
      if (buttons.length === 0 || buttons.length > 10) return;
      for (const btn of Array.from(buttons)) {
        if (btn.closest("[data-agy-powertools-root],[data-agy-ext-root]")) continue;
        addText(btn.textContent);
        if (hints.length >= 8) return;
      }
    };
    const pane = card.closest('[data-testid="conversation-view"],[data-testid="chat-pane"],main,section') || card.parentElement;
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
  const syncComposerBadge = (model, repo) => {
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
    if (composerBadge.getAttribute("aria-label") !== aria) composerBadge.setAttribute("aria-label", aria);
    let after = anchor;
    while (after.nextElementSibling?.hasAttribute("data-agy-powertools-root")) {
      after = after.nextElementSibling;
    }
    if (after.nextElementSibling !== composerBadge) {
      for (const stale of Array.from(document.querySelectorAll('[data-agy-ext-root="agy-git-composer"]'))) {
        if (stale !== composerBadge) stale.remove();
      }
      parent.insertBefore(composerBadge, after.nextSibling);
    }
  };
  const navLabelRe = /^(?:(?:审查|评审|review)(?:\s*[+-]\d+){0,2}|(?:文件|终端|插件|files?|terminal|plugins?)(?:\s*\d+)?)\s*[>›]?$/i;
  const dividerBorder = "1px solid color-mix(in srgb,currentColor 9%,transparent)";
  const isDescendant = (node, ancestor) => {
    for (let cur = node.parentElement; cur; cur = cur.parentElement) {
      if (cur === ancestor) return true;
    }
    return false;
  };
  const findLowestCommonAncestor = (a, b, stop) => {
    const ancestors = /* @__PURE__ */ new Set();
    for (let cur = a; cur; cur = cur.parentElement) {
      ancestors.add(cur);
      if (cur === stop) break;
    }
    for (let cur = b; cur; cur = cur.parentElement) {
      if (ancestors.has(cur)) return cur;
      if (cur === stop) break;
    }
    return null;
  };
  const findOverviewMount = (panel, host) => {
    const candidates = Array.from(panel.querySelectorAll('button,a,[role="button"],li,div')).filter((el) => {
      if (el.closest("[data-agy-ext-root],[data-agy-powertools-root]")) return false;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      return text.length > 0 && text.length <= 40 && navLabelRe.test(text);
    });
    const navItems = candidates.filter((el) => !candidates.some((other) => other !== el && isDescendant(el, other)));
    if (navItems.length >= 2) {
      const lca = findLowestCommonAncestor(navItems[0], navItems[navItems.length - 1], panel);
      if (lca && lca !== panel && lca !== host && lca.parentElement) {
        return { parent: lca.parentElement, after: lca };
      }
      if (lca) {
        let row = navItems[navItems.length - 1];
        while (row.parentElement && row.parentElement !== lca) row = row.parentElement;
        return { parent: lca, after: row };
      }
    }
    return { parent: host, after: null };
  };
  const hasBorder = (el, side) => !!el && parseFloat(getComputedStyle(el)[side] || "0") > 0;
  const isEmptyDivider = (el) => !!el && (el.tagName === "HR" || el.children.length === 0 && !(el.textContent || "").trim());
  let queued = "";
  let queuedAction = "commit";
  let mountedId = "";
  let pendingId = "";
  let expiry;
  button.onclick = (event) => {
    event.stopPropagation();
    if (!event.isTrusted || !button.isConnected || button.disabled || !mountedId || mountedId !== current()) return;
    queued = mountedId;
    queuedAction = "commit";
    button.disabled = true;
    commitAllButton.disabled = true;
    pushButton.disabled = true;
    label.textContent = texts[activeLocale].checking;
    note.hidden = true;
  };
  commitAllButton.onclick = (event) => {
    event.stopPropagation();
    if (!event.isTrusted || !commitAllButton.isConnected || commitAllButton.disabled || !mountedId || mountedId !== current()) return;
    queued = mountedId;
    queuedAction = "commitAll";
    button.disabled = true;
    commitAllButton.disabled = true;
    pushButton.disabled = true;
    commitAllLabel.textContent = texts[activeLocale].checking;
    note.hidden = true;
  };
  pushButton.onclick = (event) => {
    event.stopPropagation();
    if (!event.isTrusted || !pushButton.isConnected || pushButton.disabled || !mountedId || mountedId !== current()) return;
    queued = mountedId;
    queuedAction = "push";
    button.disabled = true;
    commitAllButton.disabled = true;
    pushButton.disabled = true;
    pushLabel.textContent = texts[activeLocale].pushing;
    note.hidden = true;
  };
  function tick(feedback, locale, repo) {
    clearTimeout(expiry);
    expiry = setTimeout(() => {
      root.remove();
      composerBadge.remove();
    }, 1e4);
    activeLocale = locale === "en" ? "en" : "zh";
    const copy = texts[activeLocale];
    if (button.title !== copy.buttonTitle) button.title = copy.buttonTitle;
    if (commitAllButton.title !== copy.commitAllTitle) commitAllButton.title = copy.commitAllTitle;
    if (pushButton.title !== copy.pushTitle) pushButton.title = copy.pushTitle;
    if (open.title !== copy.openTitle) {
      open.title = copy.openTitle;
      open.setAttribute("aria-label", copy.openTitle);
    }
    const id = current();
    const model = findModelTrigger();
    const projectHints = collectProjectHints(model);
    syncComposerBadge(model, repo);
    const inFlight = feedback?.state === "busy";
    if (pendingId !== id || !inFlight) pendingId = "";
    const panel = id && document.querySelector('[data-testid="overview-panel"]');
    if (!panel) {
      root.remove();
      mountedId = queued = "";
      queuedAction = "commit";
      return { intent: "", conversationId: id, projectHints };
    }
    const host = Array.from(panel.children).find((child) => /^(auto|scroll|overlay)$/.test(getComputedStyle(child).overflowY)) ?? panel;
    const mount = findOverviewMount(panel, host);
    const alreadyMounted = mount.after ? root.parentElement === mount.parent && mount.after.nextElementSibling === root : root.parentElement === mount.parent && mount.parent.lastElementChild === root;
    if (!alreadyMounted) {
      for (const stale of Array.from(panel.querySelectorAll('[data-agy-ext-root="agy-git"]'))) {
        if (stale !== root) stale.remove();
      }
      if (mount.after) mount.parent.insertBefore(root, mount.after.nextSibling);
      else mount.parent.append(root);
    }
    if (mount.after) {
      const next = root.nextElementSibling;
      root.style.borderTop = hasBorder(mount.after, "borderBottomWidth") ? "none" : dividerBorder;
      root.style.borderBottom = next && !isEmptyDivider(next) && !hasBorder(next, "borderTopWidth") ? dividerBorder : "none";
    } else {
      root.style.borderTop = dividerBorder;
      root.style.borderBottom = "none";
    }
    mountedId = id;
    const intent = queued === id && !inFlight ? queued : "";
    const intentAction = intent ? queuedAction : void 0;
    if (intent) pendingId = intent;
    queued = "";
    queuedAction = "commit";
    const info = feedback?.id === id ? feedback : void 0;
    const busy2 = !!intent || inFlight;
    const activeAction = intentAction ?? (inFlight && info ? info.action ?? "commit" : void 0);
    const title = intentAction === "commit" ? copy.checking : inFlight ? info ? activeAction === "commit" ? copy.committing : copy.idle : copy.otherBusy : copy.idle;
    const commitAllTitleText = intentAction === "commitAll" ? copy.checking : inFlight && info && activeAction === "commitAll" ? copy.committingAll : copy.commitAllIdle;
    const pushTitleText = activeAction === "push" ? copy.pushing : copy.pushIdle;
    if (label.textContent !== title) label.textContent = title;
    if (commitAllLabel.textContent !== commitAllTitleText) commitAllLabel.textContent = commitAllTitleText;
    if (pushLabel.textContent !== pushTitleText) pushLabel.textContent = pushTitleText;
    if (button.disabled !== busy2) button.disabled = busy2;
    if (commitAllButton.disabled !== busy2) commitAllButton.disabled = busy2;
    if (pushButton.disabled !== busy2) pushButton.disabled = busy2;
    button.style.cursor = busy2 ? "progress" : "pointer";
    commitAllButton.style.cursor = busy2 ? "progress" : "pointer";
    pushButton.style.cursor = busy2 ? "progress" : "pointer";
    button.style.opacity = busy2 ? ".7" : "1";
    commitAllButton.style.opacity = busy2 ? ".7" : "1";
    pushButton.style.opacity = busy2 ? ".7" : "1";
    const lastAction = info?.action ?? "commit";
    const nextHighlight = !busy2 && info?.state === "success" && (lastAction === "commit" || lastAction === "commitAll");
    if (nextHighlight !== pushHighlighted) {
      pushHighlighted = nextHighlight;
      applyPushTone(false);
    }
    const text = intent ? "" : info?.text ?? "";
    if (note.textContent !== text) note.textContent = text;
    if (note.hidden !== !text) note.hidden = !text;
    note.style.color = info?.state === "error" ? "var(--error, currentColor)" : "var(--muted-foreground, currentColor)";
    return intent ? { intent, action: intentAction, conversationId: id, projectHints } : { intent: "", conversationId: id, projectHints };
  }
  return { tick, pending: () => pendingId === current() ? pendingId : "" };
}

// src/overview/commit.ts
import { randomUUID } from "node:crypto";
import fs9 from "node:fs";
import os5 from "node:os";
import path8 from "node:path";

// src/shared/line-history.ts
import { createHash } from "node:crypto";
import fs2 from "node:fs";

// src/shared/git.ts
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
var GIT_MAX_BUFFER = 16 * 1024 * 1024;
var DEFAULT_DIFF_MAX_BYTES = 120 * 1024;
var GIT_LOCAL_TIMEOUT_MS = 6e4;
var GIT_NETWORK_TIMEOUT_MS = 5 * 6e4;
var CONFLICT_CODES = /* @__PURE__ */ new Set(["DD", "AU", "UD", "UA", "DU", "AA", "UU"]);
function toPosixRelPath(relPath) {
  return relPath.replace(/\\/g, "/").replace(/^\.\//, "");
}
function resolveExistingRealpath(targetPath) {
  let current = targetPath;
  const tail = [];
  for (; ; ) {
    if (fs.existsSync(current)) {
      const realCurrent = fs.realpathSync(current);
      return tail.length > 0 ? path.join(realCurrent, ...tail.reverse()) : realCurrent;
    }
    const parent = path.dirname(current);
    if (parent === current) return null;
    tail.push(path.basename(current));
    current = parent;
  }
}
function assertPathInsideRepo(repoRoot, targetPath) {
  const realRoot = fs.realpathSync(repoRoot);
  let candidate = path.isAbsolute(targetPath) ? path.resolve(targetPath) : path.resolve(realRoot, targetPath);
  let normalizedRel = path.relative(realRoot, candidate);
  if (!normalizedRel || normalizedRel === "." || normalizedRel.startsWith("..") || path.isAbsolute(normalizedRel)) {
    const resolvedCandidate = resolveExistingRealpath(candidate);
    if (resolvedCandidate) {
      const resolvedRel = path.relative(realRoot, resolvedCandidate);
      if (resolvedRel && resolvedRel !== "." && !resolvedRel.startsWith("..") && !path.isAbsolute(resolvedRel)) {
        candidate = resolvedCandidate;
        normalizedRel = resolvedRel;
      }
    }
  }
  if (!normalizedRel || normalizedRel === "." || normalizedRel.startsWith("..") || path.isAbsolute(normalizedRel)) {
    throw new Error(`\u8DEF\u5F84\u8D8A\u754C\uFF1A${targetPath} \u4E0D\u5728\u4ED3\u5E93 ${repoRoot} \u5185`);
  }
  const parts = toPosixRelPath(normalizedRel).split("/");
  if (parts[0] === ".git") {
    throw new Error(`\u4E0D\u5141\u8BB8\u76F4\u63A5\u64CD\u4F5C .git \u5185\u90E8\u8DEF\u5F84\uFF1A${targetPath}`);
  }
  if (fs.existsSync(candidate)) {
    const realCandidate = fs.realpathSync(candidate);
    const realRel = path.relative(realRoot, realCandidate);
    if (realRel.startsWith("..") || path.isAbsolute(realRel)) {
      throw new Error(`\u7B26\u53F7\u94FE\u63A5\u8D8A\u754C\uFF1A${targetPath} \u6307\u5411\u4ED3\u5E93\u5916\u90E8`);
    }
  } else {
    const parent = path.dirname(candidate);
    if (fs.existsSync(parent)) {
      const realParent = fs.realpathSync(parent);
      const parentRel = path.relative(realRoot, realParent);
      if (parentRel.startsWith("..") || path.isAbsolute(parentRel)) {
        throw new Error(`\u7236\u76EE\u5F55\u7B26\u53F7\u94FE\u63A5\u8D8A\u754C\uFF1A${targetPath}`);
      }
    }
  }
  return {
    absPath: candidate,
    relPath: toPosixRelPath(normalizedRel)
  };
}
async function runGit(cwd, args, opts = {}) {
  const fullArgs = ["-c", "core.quotepath=false", ...args];
  const maxBuffer = opts.maxBuffer ?? GIT_MAX_BUFFER;
  const timeoutMs = opts.timeoutMs ?? GIT_LOCAL_TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    const child = spawn("git", fullArgs, {
      cwd,
      stdio: ["pipe", "pipe", "pipe"],
      env: {
        ...process.env,
        ...opts.indexFile && { GIT_INDEX_FILE: opts.indexFile, GIT_LITERAL_PATHSPECS: "1" },
        GIT_TERMINAL_PROMPT: "0",
        LC_ALL: "C"
      }
    });
    const stdoutChunks = [];
    const stderrChunks = [];
    let totalBytes = 0;
    let settled = false;
    let timer = null;
    const fail = (message) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      reject(new Error(`git ${args[0] ?? ""} \u5931\u8D25: ${message}`));
    };
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      resolve(result);
    };
    timer = setTimeout(() => {
      child.kill("SIGKILL");
      fail(`\u8D85\u65F6\uFF08${Math.round(timeoutMs / 1e3)} \u79D2\uFF09`);
    }, timeoutMs);
    if (typeof timer.unref === "function") timer.unref();
    child.stdout.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBuffer) {
        child.kill("SIGKILL");
        fail(`\u8F93\u51FA\u8D85\u8FC7\u6700\u5927\u7F13\u51B2 (${maxBuffer} bytes)`);
        return;
      }
      stdoutChunks.push(chunk);
    });
    child.stderr.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBuffer) {
        child.kill("SIGKILL");
        fail(`\u8F93\u51FA\u8D85\u8FC7\u6700\u5927\u7F13\u51B2 (${maxBuffer} bytes)`);
        return;
      }
      stderrChunks.push(chunk);
    });
    child.on("error", (err) => {
      fail(err.message || "Failed to spawn git");
    });
    child.on("close", (code) => {
      if (settled) return;
      const stdout = Buffer.concat(stdoutChunks).toString("utf8");
      const stderr = Buffer.concat(stderrChunks).toString("utf8");
      if (code === 0) {
        finish({ stdout, stderr });
      } else {
        const detail = (stderr || stdout || `exit code ${code}`).trim();
        reject(new Error(`git ${args[0] ?? ""} \u5931\u8D25: ${detail}`));
      }
    });
    if (opts.input !== void 0) {
      child.stdin.end(opts.input, "utf8");
    } else {
      child.stdin.end();
    }
  });
}
async function findRepoRoot(inputPath) {
  if (!inputPath || !inputPath.trim()) return null;
  let dir = path.resolve(inputPath.trim());
  try {
    if (fs.existsSync(dir) && fs.statSync(dir).isFile()) {
      dir = path.dirname(dir);
    }
  } catch {
    return null;
  }
  while (!fs.existsSync(dir)) {
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  try {
    const { stdout } = await runGit(dir, ["rev-parse", "--show-toplevel"]);
    const root = stdout.trim();
    return root ? fs.realpathSync(root) : null;
  } catch {
    return null;
  }
}
async function hasHeadCommit(repoRoot) {
  try {
    await runGit(repoRoot, ["rev-parse", "--verify", "HEAD"]);
    return true;
  } catch {
    return false;
  }
}
function parseBranchHeader(headerLine) {
  const body = headerLine.startsWith("## ") ? headerLine.slice(3) : headerLine;
  if (body.startsWith("No commits yet on ")) {
    return {
      branch: body.slice("No commits yet on ".length).trim() || "main",
      ahead: 0,
      behind: 0,
      isInitialCommit: true,
      isDetached: false
    };
  }
  if (body.startsWith("Initial commit on ")) {
    return {
      branch: body.slice("Initial commit on ".length).trim() || "main",
      ahead: 0,
      behind: 0,
      isInitialCommit: true,
      isDetached: false
    };
  }
  if (body.startsWith("HEAD (no branch)")) {
    return {
      branch: "HEAD (detached)",
      ahead: 0,
      behind: 0,
      isInitialCommit: false,
      isDetached: true
    };
  }
  let branchPart = body;
  let ahead = 0;
  let behind = 0;
  const bracketMatch = body.match(/^(.*?)\s+\[(.+)\]$/);
  if (bracketMatch) {
    branchPart = bracketMatch[1];
    const meta = bracketMatch[2];
    const aheadMatch = meta.match(/ahead (\d+)/);
    const behindMatch = meta.match(/behind (\d+)/);
    if (aheadMatch) ahead = Number(aheadMatch[1]);
    if (behindMatch) behind = Number(behindMatch[1]);
  }
  const dotsIdx = branchPart.indexOf("...");
  if (dotsIdx !== -1) {
    return {
      branch: branchPart.slice(0, dotsIdx),
      upstream: branchPart.slice(dotsIdx + 3),
      ahead,
      behind,
      isInitialCommit: false,
      isDetached: false
    };
  }
  return {
    branch: branchPart.trim() || "HEAD",
    ahead,
    behind,
    isInitialCommit: false,
    isDetached: false
  };
}
async function getRepoStatus(repoRoot) {
  const { stdout } = await runGit(repoRoot, ["status", "--porcelain=v1", "-b", "-uall", "-z"]);
  const tokens = stdout.split("\0");
  const branchToken = tokens[0] ?? "## HEAD";
  const branchInfo = parseBranchHeader(branchToken);
  const files = [];
  for (let i = 1; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || token.length < 4) continue;
    const indexStatus = token[0];
    const workTreeStatus = token[1];
    const statusCode = `${indexStatus}${workTreeStatus}`;
    const filePath = toPosixRelPath(token.slice(3));
    let origPath;
    if (indexStatus === "R" || indexStatus === "C" || workTreeStatus === "R" || workTreeStatus === "C") {
      const next = tokens[i + 1];
      if (next) {
        origPath = toPosixRelPath(next);
        i += 1;
      }
    }
    const untracked = statusCode === "??";
    const conflicted = CONFLICT_CODES.has(statusCode);
    const staged = !untracked && !conflicted && indexStatus !== " ";
    const unstaged = !untracked && !conflicted && workTreeStatus !== " ";
    files.push({
      path: filePath,
      origPath,
      indexStatus,
      workTreeStatus,
      staged,
      unstaged,
      untracked,
      conflicted,
      statusCode: untracked ? "?" : statusCode.trim() || statusCode
    });
  }
  let isInitialCommit = branchInfo.isInitialCommit;
  if (!isInitialCommit) {
    isInitialCommit = !await hasHeadCommit(repoRoot);
  }
  return {
    repoRoot,
    repoName: path.basename(repoRoot),
    branch: branchInfo.branch,
    upstream: branchInfo.upstream,
    ahead: branchInfo.ahead,
    behind: branchInfo.behind,
    isInitialCommit,
    isDetached: branchInfo.isDetached,
    hasConflicts: files.some((f) => f.conflicted),
    files
  };
}
function truncateDiff(text, maxBytes) {
  const buf = Buffer.from(text, "utf8");
  if (buf.byteLength <= maxBytes) return text;
  const sliced = buf.subarray(0, maxBytes).toString("utf8");
  const lastNewline = sliced.lastIndexOf("\n");
  const safeSlice = lastNewline > maxBytes * 0.5 ? sliced.slice(0, lastNewline) : sliced;
  const kb = (buf.byteLength / 1024).toFixed(1);
  return `${safeSlice}

... [Diff \u5DF2\u622A\u65AD\uFF1A\u539F\u59CB\u603B\u5927\u5C0F ${kb} KB\uFF0C\u5DF2\u4FDD\u7559\u524D ${(maxBytes / 1024).toFixed(0)} KB] ...`;
}
function buildUntrackedDiff(repoRoot, relPath, maxBytes) {
  const { absPath } = assertPathInsideRepo(repoRoot, relPath);
  if (!fs.existsSync(absPath)) {
    return `--- /dev/null
+++ b/${relPath}
(\u6587\u4EF6\u5DF2\u4E0D\u5B58\u5728)`;
  }
  const stat = fs.statSync(absPath);
  if (stat.isDirectory()) {
    return `diff --git a/${relPath} b/${relPath}
(\u76EE\u5F55\uFF1A${relPath})`;
  }
  const maxRead = Math.min(stat.size, maxBytes * 2);
  const fd = fs.openSync(absPath, "r");
  try {
    const buffer = Buffer.alloc(maxRead);
    const bytesRead = fs.readSync(fd, buffer, 0, maxRead, 0);
    const sample = buffer.subarray(0, Math.min(bytesRead, 4096));
    if (sample.includes(0)) {
      return `diff --git a/${relPath} b/${relPath}
new file mode 100644
Binary file ${relPath} (${stat.size} bytes)`;
    }
    const content = buffer.subarray(0, bytesRead).toString("utf8");
    const lines2 = content.split(/\r?\n/);
    if (lines2.length > 0 && lines2[lines2.length - 1] === "") {
      lines2.pop();
    }
    const body = lines2.map((l) => `+${l}`).join("\n");
    const header = `diff --git a/${relPath} b/${relPath}
new file mode 100644
--- /dev/null
+++ b/${relPath}
@@ -0,0 +1,${Math.max(lines2.length, 1)} @@
`;
    return truncateDiff(`${header}${body}`, maxBytes);
  } finally {
    fs.closeSync(fd);
  }
}
async function getFileDiff(repoRoot, filePath, opts = {}) {
  const maxBytes = opts.maxBytes ?? DEFAULT_DIFF_MAX_BYTES;
  const { relPath } = assertPathInsideRepo(repoRoot, filePath);
  const status = await getRepoStatus(repoRoot);
  const entry = status.files.find((f) => f.path === relPath);
  if (entry?.untracked && !opts.staged) {
    return buildUntrackedDiff(repoRoot, relPath, maxBytes);
  }
  if (opts.staged) {
    const { stdout } = await runGit(repoRoot, ["diff", "--cached", "--", relPath]);
    if (stdout.trim()) return truncateDiff(stdout, maxBytes);
    return "(\u8BE5\u6587\u4EF6\u5728\u6682\u5B58\u533A\u65E0\u5DEE\u5F02)";
  }
  if (opts.wholeFile && entry?.staged && entry.unstaged && await hasHeadCommit(repoRoot)) {
    const paths = entry.origPath ? [entry.origPath, relPath] : [relPath];
    const { stdout } = await runGit(repoRoot, ["diff", "HEAD", "--", ...paths]);
    return truncateDiff(stdout, maxBytes);
  }
  const { stdout: workingDiff } = await runGit(repoRoot, ["diff", "--", relPath]);
  if (workingDiff.trim()) {
    return truncateDiff(workingDiff, maxBytes);
  }
  const { stdout: cachedDiff } = await runGit(repoRoot, ["diff", "--cached", "--", relPath]);
  if (cachedDiff.trim()) {
    return truncateDiff(cachedDiff, maxBytes);
  }
  if (entry?.untracked) {
    return buildUntrackedDiff(repoRoot, relPath, maxBytes);
  }
  return "(\u672A\u68C0\u6D4B\u5230\u6587\u672C\u5DEE\u5F02)";
}
async function getFilesCombinedDiff(repoRoot, files, maxBytes = 32 * 1024, staged = false) {
  const chunks = [];
  let usedBytes = 0;
  for (const file of files) {
    if (usedBytes >= maxBytes) {
      chunks.push(`
... [\u5269\u4F59\u6587\u4EF6 diff \u5DF2\u7701\u7565\uFF0C\u5171 ${files.length} \u4E2A\u6587\u4EF6] ...`);
      break;
    }
    const perFileLimit = Math.max(2048, Math.min(8192, maxBytes - usedBytes));
    const diff = await getFileDiff(repoRoot, file, { maxBytes: perFileLimit, staged, wholeFile: !staged });
    chunks.push(diff);
    usedBytes += Buffer.byteLength(diff, "utf8");
  }
  return truncateDiff(chunks.join("\n\n"), maxBytes);
}
function validateFileList(repoRoot, files) {
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const f of files) {
    const { relPath } = assertPathInsideRepo(repoRoot, f);
    if (!seen.has(relPath)) {
      seen.add(relPath);
      result.push(relPath);
    }
  }
  return result;
}
async function stageFiles(repoRoot, files) {
  const valid = validateFileList(repoRoot, files);
  if (valid.length === 0) return;
  await runGit(repoRoot, ["add", "-A", "--", ...valid]);
}
async function stageAll(repoRoot) {
  await runGit(repoRoot, ["add", "-A"]);
}
async function unstageFiles(repoRoot, files) {
  const valid = validateFileList(repoRoot, files);
  if (valid.length === 0) return;
  const hasHead = await hasHeadCommit(repoRoot);
  if (hasHead) {
    await runGit(repoRoot, ["reset", "-q", "HEAD", "--", ...valid]);
  } else {
    await runGit(repoRoot, ["rm", "--cached", "-r", "-q", "--ignore-unmatch", "--", ...valid]);
  }
}
async function unstageAll(repoRoot) {
  const hasHead = await hasHeadCommit(repoRoot);
  if (hasHead) {
    await runGit(repoRoot, ["reset", "-q", "HEAD"]);
  } else {
    await runGit(repoRoot, ["rm", "--cached", "-r", "-q", "--ignore-unmatch", "."]);
  }
}
function assertNotNestedRepository(repoRoot, relPath) {
  const { absPath } = assertPathInsideRepo(repoRoot, relPath);
  let stat;
  try {
    stat = fs.lstatSync(absPath);
  } catch {
    return;
  }
  if (!stat.isDirectory()) return;
  if (fs.existsSync(path.join(absPath, ".git"))) {
    throw new Error(
      `${relPath} \u662F\u4E00\u4E2A\u672A\u8DDF\u8E2A\u7684\u5D4C\u5957 Git \u4ED3\u5E93\uFF0C\u653E\u5F03\u6539\u52A8\u4F1A\u5220\u9664\u4ED3\u5E93\u5185\u7684\u6240\u6709\u63D0\u4EA4\u3002\u8BF7\u5148\u628A\u5B83\u79FB\u51FA\u5DE5\u4F5C\u533A\uFF0C\u6216\u624B\u52A8\u5904\u7406\u3002`
    );
  }
}
function normalizeEntryKey(relPath) {
  return relPath.replace(/\/+$/, "");
}
async function restoreWorktreeFromIndex(repoRoot, relPath) {
  try {
    await runGit(repoRoot, ["restore", "--worktree", "--", relPath]);
  } catch {
    await runGit(repoRoot, ["checkout", "--", relPath]);
  }
}
async function discardFiles(repoRoot, files, opts = {}) {
  const side = opts.side ?? "worktree";
  const valid = validateFileList(repoRoot, files);
  if (valid.length === 0) return;
  const status = await getRepoStatus(repoRoot);
  const entryMap = new Map(status.files.map((f) => [normalizeEntryKey(f.path), f]));
  const hasHead = await hasHeadCommit(repoRoot);
  const toDelete = [];
  const toRestoreFromIndex = [];
  const toRestoreFromHead = [];
  const toUnstage = [];
  for (const rawPath of valid) {
    const entry = entryMap.get(normalizeEntryKey(rawPath));
    if (!entry) continue;
    if (side === "worktree" && entry.staged && !entry.unstaged && !entry.untracked) continue;
    if (entry.untracked) {
      toDelete.push(entry.path);
      continue;
    }
    const newInIndex = entry.indexStatus === "A" || !hasHead;
    if (entry.origPath) {
      if (side === "all") {
        await runGit(repoRoot, ["reset", "-q", "HEAD", "--", entry.origPath, entry.path]);
        await runGit(repoRoot, ["checkout", "HEAD", "--", entry.origPath]);
        toDelete.push(entry.path);
      } else {
        await restoreWorktreeFromIndex(repoRoot, entry.path);
        await restoreWorktreeFromIndex(repoRoot, entry.origPath);
      }
      continue;
    }
    if (side === "all") {
      if (newInIndex) {
        toUnstage.push(entry.path);
        toDelete.push(entry.path);
      } else {
        toRestoreFromHead.push(entry.path);
      }
      continue;
    }
    toRestoreFromIndex.push(entry.path);
  }
  for (const relPath of [...toDelete, ...toUnstage]) {
    assertNotNestedRepository(repoRoot, relPath);
  }
  if (toUnstage.length > 0) {
    await runGit(repoRoot, ["rm", "--cached", "-r", "-q", "--ignore-unmatch", "--", ...toUnstage]);
  }
  for (const relPath of toDelete) {
    const { absPath } = assertPathInsideRepo(repoRoot, relPath);
    fs.rmSync(absPath, { recursive: true, force: true });
  }
  for (const relPath of toRestoreFromIndex) {
    await restoreWorktreeFromIndex(repoRoot, relPath);
  }
  if (toRestoreFromHead.length > 0) {
    await runGit(repoRoot, ["checkout", "HEAD", "--", ...toRestoreFromHead]);
  }
}
function appendSessionTrailer(message, sessionTrailer) {
  const trimmed = message.trim();
  if (!sessionTrailer || !sessionTrailer.trim()) {
    return trimmed;
  }
  if (/^Antigravity-Session:/im.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}

Antigravity-Session: ${sessionTrailer.trim()}`;
}
async function commitFiles(repoRoot, opts) {
  const rawMessage = opts.message?.trim();
  if (!rawMessage) {
    throw new Error("Commit message \u4E0D\u80FD\u4E3A\u7A7A");
  }
  const finalMessage = appendSessionTrailer(rawMessage, opts.sessionTrailer);
  if (opts.expectedStaged && (opts.files?.length || opts.stageAll)) {
    throw new Error("\u6682\u5B58\u533A\u63D0\u4EA4\u4E0D\u80FD\u540C\u65F6\u6307\u5B9A\u5DE5\u4F5C\u533A\u6587\u4EF6");
  }
  const requestedFiles = opts.files && opts.files.length > 0 ? validateFileList(repoRoot, opts.files) : [];
  if (requestedFiles.length > 0) {
    const status = await getRepoStatus(repoRoot);
    const entryMap = new Map(status.files.map((f) => [f.path, f]));
    const targetSet = new Set(requestedFiles);
    const activeTargets = requestedFiles.filter((f) => entryMap.has(f));
    if (activeTargets.length !== requestedFiles.length) {
      throw new Error("\u6240\u9009\u6587\u4EF6\u8303\u56F4\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u65B0\u786E\u8BA4");
    }
    const untrackedTargets = activeTargets.filter((f) => entryMap.get(f)?.untracked);
    const otherStaged = status.files.filter((f) => f.staged && !targetSet.has(f.path)).map((f) => f.path);
    const hasHead = await hasHeadCommit(repoRoot);
    if (!hasHead) {
      if (otherStaged.length > 0) {
        await unstageFiles(repoRoot, otherStaged);
      }
      try {
        await runGit(repoRoot, ["add", "-A", "--", ...activeTargets]);
        await runGit(repoRoot, ["commit", "-F", "-"], { input: `${finalMessage}
` });
      } finally {
        if (otherStaged.length > 0) {
          await runGit(repoRoot, ["add", "-A", "--", ...otherStaged]).catch(() => void 0);
        }
      }
    } else {
      if (untrackedTargets.length > 0) {
        await runGit(repoRoot, ["add", "-A", "--", ...untrackedTargets]);
      }
      const commitPaths = new Set(activeTargets);
      for (const f of activeTargets) {
        const entry = entryMap.get(f);
        if (entry?.origPath) commitPaths.add(entry.origPath);
      }
      try {
        const commitArgs2 = ["commit", "--only"];
        if (opts.amend) commitArgs2.push("--amend");
        commitArgs2.push("-F", "-", "--", ...commitPaths);
        await runGit(repoRoot, commitArgs2, { input: `${finalMessage}
` });
      } catch (err) {
        if (untrackedTargets.length > 0) {
          await unstageFiles(repoRoot, untrackedTargets).catch(() => void 0);
        }
        throw err;
      }
    }
    const { stdout: headHash2 } = await runGit(repoRoot, ["rev-parse", "HEAD"]);
    const { stdout: shortHash2 } = await runGit(repoRoot, ["rev-parse", "--short", "HEAD"]);
    return {
      hash: headHash2.trim(),
      shortHash: shortHash2.trim(),
      subject: finalMessage.split(/\r?\n/)[0] ?? "",
      committedFiles: activeTargets
    };
  }
  if (opts.stageAll) {
    await stageAll(repoRoot);
  }
  const statusBefore = await getRepoStatus(repoRoot);
  const stagedFiles = statusBefore.files.filter((f) => f.staged).map((f) => f.path);
  if (opts.expectedStaged && !samePaths(opts.expectedStaged, stagedFiles)) {
    throw new Error("\u6682\u5B58\u8303\u56F4\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u65B0\u786E\u8BA4\u63D0\u4EA4\u6587\u4EF6");
  }
  if (stagedFiles.length === 0 && !opts.amend) {
    throw new Error("\u6682\u5B58\u533A\u4E3A\u7A7A\uFF0C\u6CA1\u6709\u53EF\u63D0\u4EA4\u7684\u6587\u4EF6\uFF08\u8BF7\u5148\u6682\u5B58\u6587\u4EF6\u6216\u52FE\u9009 stageAll\uFF09");
  }
  const commitArgs = ["commit"];
  if (opts.amend) commitArgs.push("--amend");
  commitArgs.push("-F", "-");
  await runGit(repoRoot, commitArgs, { input: `${finalMessage}
` });
  const { stdout: headHash } = await runGit(repoRoot, ["rev-parse", "HEAD"]);
  const { stdout: shortHash } = await runGit(repoRoot, ["rev-parse", "--short", "HEAD"]);
  return {
    hash: headHash.trim(),
    shortHash: shortHash.trim(),
    subject: finalMessage.split(/\r?\n/)[0] ?? "",
    committedFiles: stagedFiles
  };
}
async function listBranches(repoRoot) {
  const hasHead = await hasHeadCommit(repoRoot);
  if (!hasHead) {
    const status = await getRepoStatus(repoRoot);
    return [
      {
        name: status.branch,
        current: true,
        remote: false
      }
    ];
  }
  const format = "%(HEAD)%1f%(refname:short)%1f%(refname)%1f%(upstream:short)%1f%(contents:subject)";
  const { stdout } = await runGit(repoRoot, [
    "for-each-ref",
    `--format=${format}`,
    "--sort=-committerdate",
    "refs/heads",
    "refs/remotes"
  ]);
  const branches = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [headMark, shortName, fullRef, upstream, subject] = line.split("");
    if (shortName.endsWith("/HEAD")) continue;
    branches.push({
      name: shortName,
      current: headMark === "*",
      remote: fullRef?.startsWith("refs/remotes/") ?? false,
      upstream: upstream || void 0,
      lastCommitSubject: subject || void 0
    });
  }
  return branches;
}
var BranchNotMergedError = class extends Error {
  code = "BRANCH_NOT_MERGED";
  branch;
  constructor(branch) {
    super(`\u5206\u652F ${branch} \u5305\u542B\u5C1A\u672A\u5408\u5E76\u7684\u63D0\u4EA4\uFF0C\u5E38\u89C4\u5220\u9664\u5DF2\u88AB\u62D2\u7EDD\u3002\u5982\u9700\u7EE7\u7EED\uFF0C\u8BF7\u786E\u8BA4\u5F3A\u5236\u5220\u9664\uFF08git branch -D\uFF09\u3002`);
    this.name = "BranchNotMergedError";
    this.branch = branch;
  }
};
async function checkoutBranch(repoRoot, name, create = false) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("\u5206\u652F\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A");
  if (create) {
    await runGit(repoRoot, ["checkout", "-b", trimmed]);
  } else {
    await runGit(repoRoot, ["checkout", trimmed]);
  }
}
async function deleteBranch(repoRoot, name, force = false) {
  const trimmed = name.trim();
  if (!trimmed || trimmed.startsWith("-")) {
    throw new Error("\u5206\u652F\u540D\u79F0\u65E0\u6548");
  }
  try {
    await runGit(repoRoot, ["show-ref", "--verify", "--quiet", "--", `refs/heads/${trimmed}`]);
  } catch {
    throw new Error(`\u672C\u5730\u5206\u652F ${trimmed} \u4E0D\u5B58\u5728`);
  }
  let currentBranch = "";
  try {
    const { stdout } = await runGit(repoRoot, ["symbolic-ref", "--short", "HEAD"]);
    currentBranch = stdout.trim();
  } catch {
  }
  if (currentBranch === trimmed) {
    throw new Error(`\u5F53\u524D\u6B63\u5728\u4F7F\u7528\u5206\u652F ${trimmed}\uFF0C\u65E0\u6CD5\u5220\u9664\u3002\u8BF7\u5148\u5207\u6362\u5230\u5176\u4ED6\u5206\u652F\u3002`);
  }
  try {
    await runGit(repoRoot, ["branch", force ? "-D" : "-d", "--", trimmed]);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (!force && /not fully merged/i.test(message)) {
      throw new BranchNotMergedError(trimmed);
    }
    throw err;
  }
}
async function listStashes(repoRoot) {
  const hasHead = await hasHeadCommit(repoRoot);
  if (!hasHead) return [];
  const { stdout } = await runGit(repoRoot, [
    "stash",
    "list",
    "--format=%gd%x1f%gs%x1f%cI"
  ]);
  const entries = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [ref, msg, date] = line.split("");
    const idxMatch = ref.match(/stash@\{(\d+)\}/);
    const branchMatch = msg?.match(/^(?:WIP on|On) ([^:]+):\s*(.*)$/);
    entries.push({
      ref,
      index: idxMatch ? Number(idxMatch[1]) : entries.length,
      branch: branchMatch?.[1],
      message: branchMatch?.[2] || msg || "",
      date: date || void 0
    });
  }
  return entries;
}
async function pushStash(repoRoot, message, includeUntracked = true) {
  const args = ["stash", "push"];
  if (includeUntracked) args.push("-u");
  if (message?.trim()) args.push("-m", message.trim());
  const { stdout } = await runGit(repoRoot, args);
  return stdout.trim() || "\u5DF2\u521B\u5EFA Stash";
}
async function popStash(repoRoot, ref = "stash@{0}") {
  const { stdout } = await runGit(repoRoot, ["stash", "pop", ref]);
  return stdout.trim() || `\u5DF2\u5E94\u7528\u5E76\u79FB\u9664 ${ref}`;
}
async function dropStash(repoRoot, ref) {
  if (!/^stash@\{\d+\}$/.test(ref)) {
    throw new Error(`\u65E0\u6548\u7684 stash \u5F15\u7528\uFF1A${ref}`);
  }
  const { stdout } = await runGit(repoRoot, ["stash", "drop", ref]);
  return stdout.trim() || `\u5DF2\u5220\u9664 ${ref}`;
}
function parseCommitRefs(decoration) {
  const refs = [];
  for (const raw of decoration.split(",")) {
    const token = raw.trim();
    if (!token) continue;
    if (token.startsWith("tag: ")) {
      refs.push({ name: token.slice("tag: ".length).trim(), kind: "tag", current: false });
      continue;
    }
    if (token.startsWith("HEAD -> ")) {
      refs.push({ name: token.slice("HEAD -> ".length).trim(), kind: "branch", current: true });
      continue;
    }
    if (token === "HEAD") {
      refs.push({ name: "HEAD", kind: "head", current: true });
      continue;
    }
    refs.push({ name: token, kind: "remote", current: false });
  }
  return refs;
}
function assertSafeRef(ref) {
  const trimmed = ref.trim();
  if (!trimmed || trimmed.startsWith("-") || /[\s~^:?*\[\\]/.test(trimmed)) {
    throw new Error(`\u65E0\u6548\u7684\u5F15\u7528\uFF1A${ref}`);
  }
  return trimmed;
}
async function getLog(repoRoot, limit = 25, opts = {}) {
  const hasHead = opts.ref ? true : await hasHeadCommit(repoRoot);
  if (!hasHead) return [];
  const bounded = Math.max(1, Math.min(limit, 400));
  const range = opts.ref ? assertSafeRef(opts.ref) : "HEAD";
  const { stdout } = await runGit(repoRoot, [
    "log",
    range,
    "--skip=" + Math.max(0, Math.trunc(opts.skip ?? 0)),
    "-n",
    String(bounded),
    "--format=%H%x1f%h%x1f%an%x1f%cI%x1f%s%x1f%b%x1f%P%x1f%D%x1e"
  ]);
  const localBranches = /* @__PURE__ */ new Set();
  try {
    const { stdout: branchOut } = await runGit(repoRoot, ["for-each-ref", "--format=%(refname:short)", "refs/heads"]);
    for (const name of branchOut.split(/\r?\n/)) {
      if (name.trim()) localBranches.add(name.trim());
    }
  } catch {
  }
  const entries = [];
  for (const record of stdout.split("")) {
    const trimmed = record.trim();
    if (!trimmed) continue;
    const [hash2, shortHash, author, date, subject, body = "", parents = "", decoration = ""] = trimmed.split("");
    const sessionMatch = body.match(/Antigravity-Session:\s*([^\s\r\n]+)/i);
    entries.push({
      hash: hash2,
      shortHash,
      author,
      date,
      subject,
      body: body.trim(),
      sessionId: sessionMatch?.[1],
      parents: parents.split(/\s+/).filter(Boolean),
      refs: parseCommitRefs(decoration).map((ref) => ({
        ...ref,
        kind: ref.kind === "remote" && localBranches.has(ref.name) ? "branch" : ref.kind
      }))
    });
  }
  return entries;
}
async function listTags(repoRoot, limit = 100) {
  try {
    const { stdout } = await runGit(repoRoot, [
      "for-each-ref",
      // `%(*objectname)` peels an annotated tag to the commit it points at;
      // `%(objectname)` on its own would hand back the tag object instead.
      "--format=%(refname:short)%1f%(objectname)%1f%(*objectname)%1f%(contents:subject)",
      "--sort=-creatordate",
      "refs/tags"
    ]);
    const tags = [];
    for (const line of stdout.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const [name, objectHash, peeledHash, subject] = line.split("");
      const hash2 = peeledHash || objectHash;
      if (!name || !hash2) continue;
      tags.push({ name, hash: hash2, subject: subject || void 0 });
      if (tags.length >= limit) break;
    }
    return tags;
  } catch {
    return [];
  }
}
async function getCommitFileDiff(repoRoot, hash2, opts = {}) {
  const trimmed = hash2.trim();
  if (!/^[0-9a-fA-F]{4,40}$/.test(trimmed)) {
    throw new Error(`\u65E0\u6548\u7684 commit hash\uFF1A${hash2}`);
  }
  const maxBytes = opts.maxBytes ?? DEFAULT_DIFF_MAX_BYTES;
  const base = await firstParentOf(repoRoot, trimmed) ?? EMPTY_TREE;
  const args = ["diff", "-M", "--patch", base, trimmed];
  if (opts.path) {
    const paths = [opts.path];
    if (opts.origPath && opts.origPath !== opts.path) paths.push(opts.origPath);
    args.push("--", ...paths);
  }
  const { stdout } = await runGit(repoRoot, args);
  if (!stdout.trim()) return "(\u8BE5\u6587\u4EF6\u5728\u6B64\u63D0\u4EA4\u4E2D\u6CA1\u6709\u6587\u672C\u5DEE\u5F02)";
  return truncateDiff(stdout, maxBytes);
}
var UNTRACKED_STATS_MAX_FILES = 200;
var UNTRACKED_STATS_MAX_BYTES = 2 * 1024 * 1024;
function countTextLines(absPath, byteBudget) {
  let fd;
  try {
    fd = fs.openSync(absPath, "r");
  } catch {
    return { lines: 0, bytes: 0 };
  }
  try {
    const buffer = Buffer.alloc(64 * 1024);
    let lines2 = 0;
    let read = 0;
    let lastByte = -1;
    let binary = false;
    while (read < byteBudget) {
      const bytes = fs.readSync(fd, buffer, 0, Math.min(buffer.length, byteBudget - read), null);
      if (bytes === 0) break;
      for (let i = 0; i < bytes; i += 1) {
        const byte = buffer[i];
        if (byte === 0) {
          binary = true;
          break;
        }
        if (byte === 10) lines2 += 1;
      }
      if (binary) break;
      lastByte = buffer[bytes - 1];
      read += bytes;
    }
    if (binary) return { lines: 0, bytes: -1 };
    const total = lastByte === -1 || lastByte === 10 ? lines2 : lines2 + 1;
    return { lines: total, bytes: read };
  } finally {
    fs.closeSync(fd);
  }
}
async function getChangeStats(repoRoot, files) {
  const hasHead = await hasHeadCommit(repoRoot);
  const [stagedOut, worktreeOut] = await Promise.all([
    hasHead ? runGit(repoRoot, ["diff", "--cached", "--numstat", "-z"]).then((r) => r.stdout) : (
      // Unborn HEAD: the index against nothing is exactly "all staged files".
      runGit(repoRoot, ["diff", "--cached", EMPTY_TREE, "--numstat", "-z"]).then((r) => r.stdout).catch(() => "")
    ),
    runGit(repoRoot, ["diff", "--numstat", "-z"]).then((r) => r.stdout).catch(() => "")
  ]);
  let additions = 0;
  let deletions = 0;
  let hasBinary = false;
  for (const out of [stagedOut, worktreeOut]) {
    for (const entry of parseNumstatZ(out)) {
      if (entry.additions === null) {
        hasBinary = true;
        continue;
      }
      additions += entry.additions;
      deletions += entry.deletions ?? 0;
    }
  }
  let partial = false;
  let scanned = 0;
  for (const file of files) {
    if (!file.untracked) continue;
    if (scanned >= UNTRACKED_STATS_MAX_FILES) {
      partial = true;
      break;
    }
    scanned += 1;
    let absPath;
    try {
      absPath = assertPathInsideRepo(repoRoot, file.path).absPath;
    } catch {
      continue;
    }
    let stat;
    try {
      stat = fs.statSync(absPath);
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;
    if (stat.size > UNTRACKED_STATS_MAX_BYTES) {
      partial = true;
      continue;
    }
    const counted = countTextLines(absPath, UNTRACKED_STATS_MAX_BYTES);
    if (counted.bytes < 0) {
      hasBinary = true;
      continue;
    }
    additions += counted.lines;
  }
  let lastChangeAt;
  let newest = 0;
  for (const file of files) {
    try {
      const { absPath } = assertPathInsideRepo(repoRoot, file.path);
      const mtime = fs.statSync(absPath).mtimeMs;
      if (mtime > newest) {
        newest = mtime;
        lastChangeAt = new Date(mtime).toISOString();
      }
    } catch {
    }
  }
  return { additions, deletions, hasBinary, partial, lastChangeAt };
}
var EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
async function firstParentOf(repoRoot, hash2) {
  try {
    const { stdout } = await runGit(repoRoot, ["rev-parse", "--verify", "--quiet", `${hash2}^1`]);
    return stdout.trim() || null;
  } catch {
    return null;
  }
}
async function getCommitSummary(repoRoot, hash2, limit = 400) {
  const trimmed = hash2.trim();
  if (!/^[0-9a-fA-F]{4,40}$/.test(trimmed)) {
    throw new Error(`\u65E0\u6548\u7684 commit hash\uFF1A${hash2}`);
  }
  const base = await firstParentOf(repoRoot, trimmed) ?? EMPTY_TREE;
  const diffArgs = ["diff", "-M", "-z"];
  const [{ stdout: numstatOut }, { stdout: statusOut }] = await Promise.all([
    runGit(repoRoot, [...diffArgs, "--numstat", base, trimmed]),
    runGit(repoRoot, [...diffArgs, "--name-status", base, trimmed])
  ]);
  const statuses = parseNameStatusZ(statusOut);
  const files = [];
  let additions = 0;
  let deletions = 0;
  let hasBinary = false;
  let truncated = false;
  for (const entry of parseNumstatZ(numstatOut)) {
    if (files.length >= limit) {
      truncated = true;
      break;
    }
    const status = statuses.get(entry.path) ?? statuses.get(entry.origPath ?? entry.path) ?? "M";
    if (entry.additions === null) hasBinary = true;
    else {
      additions += entry.additions;
      deletions += entry.deletions ?? 0;
    }
    files.push({
      path: entry.path,
      origPath: entry.origPath,
      status,
      additions: entry.additions,
      deletions: entry.deletions
    });
  }
  return { hash: trimmed, files, additions, deletions, hasBinary, truncated };
}
function parseNumstatZ(stdout) {
  const tokens = stdout.split("\0");
  const entries = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token) continue;
    const firstTab = token.indexOf("	");
    const secondTab = token.indexOf("	", firstTab + 1);
    if (firstTab === -1 || secondTab === -1) continue;
    const addRaw = token.slice(0, firstTab);
    const delRaw = token.slice(firstTab + 1, secondTab);
    const pathPart = token.slice(secondTab + 1);
    const additions = addRaw === "-" ? null : Number(addRaw);
    const deletions = delRaw === "-" ? null : Number(delRaw);
    if (pathPart) {
      entries.push({ path: pathPart, additions, deletions });
    } else {
      const origPath = tokens[i + 1] ?? "";
      const newPath = tokens[i + 2] ?? "";
      i += 2;
      if (newPath) entries.push({ path: newPath, origPath: origPath || void 0, additions, deletions });
    }
  }
  return entries;
}
function parseNameStatusZ(stdout) {
  const tokens = stdout.split("\0");
  const statuses = /* @__PURE__ */ new Map();
  for (let i = 0; i < tokens.length; i += 1) {
    const code = tokens[i];
    if (!code) continue;
    if (code.startsWith("R") || code.startsWith("C")) {
      const origPath = tokens[i + 1] ?? "";
      const newPath = tokens[i + 2] ?? "";
      i += 2;
      if (newPath) statuses.set(newPath, code[0]);
      if (origPath) statuses.set(origPath, code[0]);
      continue;
    }
    const path12 = tokens[i + 1] ?? "";
    i += 1;
    if (path12) statuses.set(path12, code[0]);
  }
  return statuses;
}
async function getCommitDetail(repoRoot, hash2, maxBytes = DEFAULT_DIFF_MAX_BYTES) {
  if (!/^[0-9a-fA-F]{4,40}$/.test(hash2.trim())) {
    throw new Error(`\u65E0\u6548\u7684 commit hash\uFF1A${hash2}`);
  }
  const { stdout } = await runGit(repoRoot, ["show", "--stat", "--patch", hash2.trim()]);
  return truncateDiff(stdout, maxBytes);
}
async function fetchRemote(repoRoot) {
  const { stdout, stderr } = await runGit(repoRoot, ["fetch", "--all", "--prune"], {
    timeoutMs: GIT_NETWORK_TIMEOUT_MS
  });
  return (stdout || stderr || "Fetch \u5B8C\u6210").trim();
}
async function mergeInProgress(repoRoot) {
  try {
    const { stdout } = await runGit(repoRoot, ["rev-parse", "--verify", "--quiet", "MERGE_HEAD"]);
    return Boolean(stdout.trim());
  } catch {
    return false;
  }
}
async function pullRemote(repoRoot) {
  const wasMerging = await mergeInProgress(repoRoot);
  try {
    const { stdout, stderr } = await runGit(repoRoot, ["pull"], {
      timeoutMs: GIT_NETWORK_TIMEOUT_MS
    });
    return (stdout || stderr || "Pull \u5B8C\u6210").trim();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (wasMerging || !await mergeInProgress(repoRoot)) throw err;
    try {
      await runGit(repoRoot, ["merge", "--abort"]);
    } catch (abortErr) {
      const detail = abortErr instanceof Error ? abortErr.message : String(abortErr);
      throw new Error(
        `${message}

\u62C9\u53D6\u4EA7\u751F\u51B2\u7A81\uFF0C\u4E14\u81EA\u52A8\u53D6\u6D88\u5408\u5E76\u5931\u8D25\uFF08${detail}\uFF09\u3002\u4ED3\u5E93\u4ECD\u5904\u4E8E\u5408\u5E76\u4E2D\uFF0C\u8BF7\u624B\u52A8\u6267\u884C git merge --abort\u3002`
      );
    }
    throw new Error(
      `${message}

\u62C9\u53D6\u4EA7\u751F\u51B2\u7A81\uFF0C\u5DF2\u81EA\u52A8\u53D6\u6D88\u8FD9\u6B21\u5408\u5E76\uFF0C\u5DE5\u4F5C\u533A\u672A\u6539\u52A8\u3002\u8BF7\u5148\u624B\u52A8\u5904\u7406\u672C\u5730\u6539\u52A8\uFF0C\u6216\u6539\u7528 fetch + \u624B\u52A8\u5408\u5E76\u3002`
    );
  }
}
async function resolvePushRemote(repoRoot, branch) {
  try {
    const { stdout } = await runGit(repoRoot, [
      "for-each-ref",
      "--format=%(upstream:remotename)",
      `refs/heads/${branch}`
    ]);
    const configured = stdout.trim();
    if (configured) return configured;
  } catch {
  }
  try {
    const { stdout } = await runGit(repoRoot, ["remote"]);
    const remotes = stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (remotes.includes("origin")) return "origin";
    return remotes[0] ?? null;
  } catch {
    return null;
  }
}
async function pushRemote(repoRoot, setUpstream = false) {
  const status = await getRepoStatus(repoRoot);
  const args = ["push"];
  if (setUpstream) {
    const remote = await resolvePushRemote(repoRoot, status.branch);
    if (!remote) {
      throw new Error("\u5F53\u524D\u4ED3\u5E93\u6CA1\u6709\u914D\u7F6E\u4EFB\u4F55\u8FDC\u7AEF\uFF0C\u65E0\u6CD5\u63A8\u9001\u3002\u8BF7\u5148\u6267\u884C git remote add\u3002");
    }
    args.push("-u", remote, status.branch);
  }
  const { stdout, stderr } = await runGit(repoRoot, args, { timeoutMs: GIT_NETWORK_TIMEOUT_MS });
  return (stdout || stderr || "Push \u5B8C\u6210").trim();
}
function assertCommitHash(hash2) {
  const trimmed = hash2.trim();
  if (!/^[0-9a-fA-F]{4,40}$/.test(trimmed)) {
    throw new Error(`\u65E0\u6548\u7684 commit hash\uFF1A${hash2}`);
  }
  return trimmed;
}
async function assertNoOperationInProgress(repoRoot) {
  const markers = [
    ["MERGE_HEAD", "\u5408\u5E76"],
    ["REVERT_HEAD", "\u8FD8\u539F\uFF08revert\uFF09"],
    ["CHERRY_PICK_HEAD", "\u62E3\u9009\uFF08cherry-pick\uFF09"]
  ];
  for (const [marker, label] of markers) {
    try {
      const { stdout } = await runGit(repoRoot, ["rev-parse", "--verify", "--quiet", marker]);
      if (stdout.trim()) {
        throw new Error(
          `\u4ED3\u5E93\u6B63\u5904\u4E8E${label}\u8FC7\u7A0B\u4E2D\uFF0C\u8BF7\u5148\u5728\u7EC8\u7AEF\u5B8C\u6210\u6216\u4E2D\u6B62\u5B83\uFF08git ${marker === "MERGE_HEAD" ? "merge" : marker === "REVERT_HEAD" ? "revert" : "cherry-pick"} --abort\uFF09\u3002`
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("\u4ED3\u5E93\u6B63\u5904\u4E8E")) throw err;
    }
  }
}
async function revertCommit(repoRoot, hash2, opts = {}) {
  const target = assertCommitHash(hash2);
  await assertNoOperationInProgress(repoRoot);
  if (!await hasHeadCommit(repoRoot)) {
    throw new Error("\u5F53\u524D\u5206\u652F\u8FD8\u6CA1\u6709\u4EFB\u4F55\u63D0\u4EA4\uFF0C\u6CA1\u6709\u53EF\u8FD8\u539F\u7684\u5185\u5BB9\u3002");
  }
  let parents = [];
  try {
    const { stdout } = await runGit(repoRoot, ["rev-list", "--parents", "-n", "1", target]);
    parents = stdout.trim().split(/\s+/).slice(1).filter(Boolean);
  } catch {
    throw new Error(`\u63D0\u4EA4 ${target} \u4E0D\u5728\u5F53\u524D\u4ED3\u5E93\u4E2D\u3002`);
  }
  if (parents.length > 1) {
    throw new Error(
      "\u8FD9\u662F\u5408\u5E76\u63D0\u4EA4\uFF08merge commit\uFF09\uFF0C\u8FD8\u539F\u5B83\u9700\u8981\u6307\u5B9A\u4E3B\u7EBF\u5206\u652F\uFF0C\u9762\u677F\u6682\u4E0D\u652F\u6301\u3002\u8BF7\u5728\u7EC8\u7AEF\u6267\u884C git revert -m 1 <hash>\u3002"
    );
  }
  const targetPaths = await pathsChangedByCommit(repoRoot, target);
  if (targetPaths.length === 0) {
    throw new Error(`\u63D0\u4EA4 ${target.slice(0, 7)} \u6CA1\u6709\u53EF\u8FD8\u539F\u7684\u6587\u4EF6\u6539\u52A8\uFF08\u4F8B\u5982\u7A7A\u63D0\u4EA4\uFF09\u3002`);
  }
  try {
    await runGit(repoRoot, ["revert", "--no-commit", target]);
  } catch (err) {
    const conflicted = (await getRepoStatus(repoRoot).catch(() => null))?.files.filter((f) => f.conflicted).map((f) => f.path) ?? [];
    await abortRevertQuietly(repoRoot);
    const detail = err instanceof Error ? err.message : String(err);
    if (conflicted.length > 0 || /conflict|冲突/i.test(detail)) {
      throw new Error(
        conflicted.length > 0 ? `\u8FD8\u539F ${target.slice(0, 7)} \u65F6\u53D1\u751F\u51B2\u7A81\uFF08${conflicted.join("\u3001")}\uFF09\uFF0C\u5DF2\u81EA\u52A8\u53D6\u6D88\uFF0C\u5DE5\u4F5C\u533A\u672A\u6539\u52A8\u3002` : `\u8FD8\u539F ${target.slice(0, 7)} \u65F6\u53D1\u751F\u51B2\u7A81\uFF0C\u5DF2\u81EA\u52A8\u53D6\u6D88\uFF0C\u5DE5\u4F5C\u533A\u672A\u6539\u52A8\u3002`
      );
    }
    if (/overwritten|local changes|would be/i.test(detail)) {
      throw new Error(
        `\u8FD8\u539F ${target.slice(0, 7)} \u7684\u76EE\u6807\u6587\u4EF6\u91CC\u6709\u672A\u63D0\u4EA4\u7684\u4FEE\u6539\uFF0C\u5DF2\u53D6\u6D88\uFF0C\u5DE5\u4F5C\u533A\u672A\u6539\u52A8\u3002\u8BF7\u5148\u63D0\u4EA4\u6216\u6536\u8D77\u8FD9\u4E9B\u6539\u52A8\u3002`
      );
    }
    throw new Error(`\u8FD8\u539F ${target.slice(0, 7)} \u5931\u8D25\uFF1A${detail}`);
  }
  const { stdout: changedOut } = await runGit(repoRoot, [
    "diff",
    "--cached",
    "--name-only",
    "--no-renames",
    "--",
    ...targetPaths
  ]);
  const changed = changedOut.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (changed.length === 0) {
    await abortRevertQuietly(repoRoot);
    throw new Error(`\u63D0\u4EA4 ${target.slice(0, 7)} \u5DF2\u7ECF\u88AB\u8FD8\u539F\u8FC7\u4E86\uFF0C\u6CA1\u6709\u65B0\u7684\u6539\u52A8\u53EF\u4EE5\u63D0\u4EA4\u3002`);
  }
  const subject = opts.message?.trim() || await defaultRevertMessage(repoRoot, target);
  try {
    await runGit(repoRoot, ["commit", "--only", "-F", "-", "--", ...changed], {
      input: `${subject}
`
    });
  } catch (err) {
    await runGit(repoRoot, ["reset", "--quiet", "--", ...changed]).catch(() => void 0);
    await abortRevertQuietly(repoRoot);
    throw err;
  }
  const { stdout: headHash } = await runGit(repoRoot, ["rev-parse", "HEAD"]);
  const { stdout: shortHash } = await runGit(repoRoot, ["rev-parse", "--short", "HEAD"]);
  return {
    hash: headHash.trim(),
    shortHash: shortHash.trim(),
    subject: subject.split(/\r?\n/)[0] ?? "",
    revertedFiles: changed
  };
}
async function defaultRevertMessage(repoRoot, target) {
  try {
    const { stdout: stdout2 } = await runGit(repoRoot, ["rev-parse", "--git-path", "MERGE_MSG"]);
    const relPath = stdout2.trim();
    if (relPath) {
      const absPath = path.isAbsolute(relPath) ? relPath : path.join(repoRoot, relPath);
      if (fs.existsSync(absPath)) {
        const text = fs.readFileSync(absPath, "utf8").trim();
        if (text) return text;
      }
    }
  } catch {
  }
  const { stdout } = await runGit(repoRoot, ["log", "-1", "--format=%s", target]);
  const subject = stdout.trim() || target.slice(0, 7);
  return `Revert "${subject}"

This reverts commit ${target}.`;
}
async function abortRevertQuietly(repoRoot) {
  try {
    await runGit(repoRoot, ["revert", "--abort"]);
  } catch {
  }
}
function samePaths(expected, actual) {
  const set = new Set(expected);
  return set.size === actual.length && actual.every((file) => set.has(file));
}
async function resetToCommit(repoRoot, hash2, mode = "mixed", expectedLoss) {
  const target = assertCommitHash(hash2);
  await assertNoOperationInProgress(repoRoot);
  if (!await hasHeadCommit(repoRoot)) {
    throw new Error("\u5F53\u524D\u5206\u652F\u8FD8\u6CA1\u6709\u4EFB\u4F55\u63D0\u4EA4\uFF0C\u6CA1\u6709\u53EF\u91CD\u7F6E\u7684\u76EE\u6807\u3002");
  }
  await runGit(repoRoot, ["rev-parse", "--verify", `${target}^{commit}`]);
  const { files: lostFiles, untracked: keptUntracked, collisions } = mode === "hard" ? await previewResetLoss(repoRoot, target) : { files: [], untracked: [], collisions: [] };
  if (collisions.length) {
    throw new Error("\u786C\u91CD\u7F6E\u4F1A\u8986\u76D6\u672A\u8DDF\u8E2A\u6216\u88AB\u5FFD\u7565\u7684\u6587\u4EF6\uFF0C\u8BF7\u5148\u79FB\u8D70\u6216\u5907\u4EFD\uFF1A" + collisions.join("\u3001"));
  }
  if (mode === "hard" && expectedLoss && !samePaths(expectedLoss, lostFiles)) {
    throw new Error("\u5F85\u4E22\u5F03\u6587\u4EF6\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u91CD\u7F6E\u9884\u89C8");
  }
  await runGit(repoRoot, ["reset", `--${mode}`, target]);
  const { stdout: newHash } = await runGit(repoRoot, ["rev-parse", "HEAD"]);
  const { stdout: shortHash } = await runGit(repoRoot, ["rev-parse", "--short", "HEAD"]);
  return {
    hash: newHash.trim(),
    shortHash: shortHash.trim(),
    lostFiles: mode === "hard" ? lostFiles : [],
    keptUntracked
  };
}
async function createTag(repoRoot, name, hash2, opts = {}) {
  const tagName = name.trim();
  const target = assertCommitHash(hash2);
  if (!tagName) throw new Error("\u6807\u7B7E\u540D\u4E0D\u80FD\u4E3A\u7A7A");
  try {
    await runGit(repoRoot, ["check-ref-format", `refs/tags/${tagName}`]);
  } catch {
    throw new Error(`\u4E0D\u662F\u5408\u6CD5\u7684\u6807\u7B7E\u540D\uFF1A${tagName}`);
  }
  if (tagName.startsWith("-")) {
    throw new Error(`\u6807\u7B7E\u540D\u4E0D\u80FD\u4EE5 - \u5F00\u5934\uFF1A${tagName}`);
  }
  try {
    const { stdout } = await runGit(repoRoot, ["tag", "-l", tagName]);
    if (stdout.trim()) {
      throw new Error(`\u6807\u7B7E ${tagName} \u5DF2\u7ECF\u5B58\u5728\uFF0C\u4E0D\u4F1A\u8986\u76D6\uFF08\u5DF2\u5B58\u5728\u7684\u53D1\u5E03\u6807\u8BB0\u4E0D\u5E94\u88AB\u79FB\u52A8\uFF09\u3002`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("\u6807\u7B7E")) throw err;
    throw err;
  }
  await runGit(repoRoot, ["rev-parse", "--verify", `${target}^{commit}`]);
  const args = ["tag"];
  const message = opts.message?.trim();
  if (message) args.push("-a", "-m", message);
  args.push(tagName, target);
  await runGit(repoRoot, args);
  const { stdout: shortHash } = await runGit(repoRoot, ["rev-parse", "--short", target]);
  return { name: tagName, hash: target, shortHash: shortHash.trim() };
}
async function pathsChangedByCommit(repoRoot, hash2) {
  const base = await firstParentOf(repoRoot, hash2) ?? EMPTY_TREE;
  const { stdout } = await runGit(repoRoot, [
    "diff",
    "--name-only",
    "--no-renames",
    base,
    hash2
  ]);
  return stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}
async function previewResetLoss(repoRoot, hash2) {
  const target = assertCommitHash(hash2);
  const [status, tree, others, ignoreCase] = await Promise.all([
    getRepoStatus(repoRoot),
    runGit(repoRoot, ["ls-tree", "-rz", "--name-only", target + "^{commit}"]),
    runGit(repoRoot, ["ls-files", "--others", "-z"]),
    runGit(repoRoot, ["config", "--bool", "core.ignorecase"]).then((r) => r.stdout.trim() === "true", () => false)
  ]);
  const key = (name) => ignoreCase ? name.normalize("NFC").toLowerCase() : name;
  const targets = /* @__PURE__ */ new Set();
  const dirs = /* @__PURE__ */ new Set();
  for (const name of tree.stdout.split("\0")) {
    if (!name) continue;
    const path12 = key(name);
    targets.add(path12);
    for (let i = path12.indexOf("/"); i >= 0; i = path12.indexOf("/", i + 1)) dirs.add(path12.slice(0, i));
  }
  const collisions = others.stdout.split("\0").filter((name) => {
    if (!name) return false;
    const path12 = key(name.replace(/\/$/, ""));
    if (targets.has(path12) || dirs.has(path12)) return true;
    for (let i = path12.indexOf("/"); i >= 0; i = path12.indexOf("/", i + 1)) {
      if (targets.has(path12.slice(0, i))) return true;
    }
    return false;
  });
  return {
    files: status.files.filter((f) => !f.untracked).map((f) => f.path),
    untracked: status.files.filter((f) => f.untracked).map((f) => f.path),
    collisions
  };
}

// src/shared/line-history.ts
var hash = (text) => createHash("sha256").update(text).digest("base64url").slice(0, 22);
var lines = (text) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
var maximum = 1024 * 1024;
function readText(repo, file) {
  const { absPath } = assertPathInsideRepo(repo, file);
  const stat = fs2.lstatSync(absPath);
  if (!stat.isFile() || stat.size > maximum) throw new Error("\u4E0D\u652F\u6301\u7684\u6587\u4EF6");
  const text = fs2.readFileSync(absPath, "utf8");
  if (text.includes("\0") || text.includes("\uFFFD")) throw new Error("\u975E UTF-8 \u6587\u672C");
  const rows = lines(text);
  if (rows.length > 2e4) throw new Error("\u884C\u6570\u8FC7\u591A");
  return rows;
}
async function original(repo, file, untracked) {
  if (untracked) return "";
  const { stdout } = await runGit(repo, ["show", "HEAD:" + file], { maxBuffer: maximum });
  if (stdout.includes("\0") || stdout.includes("\uFFFD")) throw new Error("\u975E UTF-8 \u6587\u672C");
  return stdout;
}
async function projectLines(repo, file, untracked, history, owner) {
  const base = await original(repo, file, untracked);
  const before = lines(base);
  const live = readText(repo, file);
  if (!history.tags || history.base !== hash(base) || live.length !== history.hashes.length || live.some((line, i2) => hash(line) !== history.hashes[i2])) {
    throw new Error(`${file} \u7684\u6539\u52A8\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5728 Git \u9762\u677F\u786E\u8BA4`);
  }
  const selected = [];
  const remaining = [];
  let i = 0, j = 0;
  for (const tag of history.tags) {
    if (tag === "=") {
      if (before[i++] !== live[j]) throw new Error(`${file} \u7684\u884C\u8BB0\u5F55\u4E0D\u5339\u914D`);
      selected.push(live[j++]);
      remaining.push("=");
    } else if (tag.startsWith("-")) {
      if (tag !== "-" + owner) {
        selected.push(before[i]);
        remaining.push(tag);
      }
      i++;
    } else if (tag.startsWith("+")) {
      if (tag === "+" + owner) selected.push(live[j]);
      remaining.push(tag === "+" + owner ? "=" : tag);
      j++;
    }
  }
  if (i !== before.length || j !== live.length || selected.slice(0, -1).some((line) => !line.endsWith("\n"))) {
    throw new Error(`${file} \u65E0\u6CD5\u5B89\u5168\u62C6\u5206\uFF0C\u8BF7\u5728 Git \u9762\u677F\u786E\u8BA4`);
  }
  const text = selected.join("");
  return { text, changed: text !== base, next: { hashes: history.hashes, tags: remaining, base: hash(text) } };
}

// src/overview/selection.ts
import fs3 from "node:fs";
import path2 from "node:path";
async function prepareSelection(repo, head, files, selection, indexFile) {
  const git = async (args, input) => (await runGit(repo, args, { indexFile, input })).stdout;
  await git(["read-tree", head || "--empty"]);
  const whole = files.filter((file) => !selection.has(file));
  if (whole.length) await git(["add", "-A", "--", ...whole]);
  for (const [file, { text }] of selection) {
    const entry = await git(["ls-files", "--stage", "--", file]);
    const mode = entry ? entry.slice(0, 6) : fs3.statSync(path2.join(repo, file)).mode & 73 ? "100755" : "100644";
    if (mode !== "100644" && mode !== "100755") throw new Error("\u5171\u7528\u6587\u4EF6\u7C7B\u578B\u4E0D\u652F\u6301\u6309\u884C\u63D0\u4EA4");
    const blob = (await git(["hash-object", "-w", "--stdin"], text)).trim();
    await git(["update-index", "--add", "--cacheinfo", mode, blob, file]);
  }
  const diff = await git(["diff", "--cached", "--no-ext-diff", "--no-textconv", "--no-renames"]);
  if (!diff.trim()) throw new Error("\u672C\u4F1A\u8BDD\u6682\u65E0\u53EF\u63D0\u4EA4\u7684\u6539\u52A8");
  return {
    diff: Buffer.from(diff).subarray(0, 14 * 1024).toString(),
    async commit(store, message, trailer, staged, conversationId) {
      await git(["commit", "-F", "-"], appendSessionTrailer(message, trailer) + "\n");
      const hash2 = (await git(["rev-parse", "HEAD"])).trim();
      const shortHash = hash2.slice(0, 8);
      try {
        const sync = files.filter((file) => !(selection.has(file) && staged.has(file)));
        if (sync.length) await runGit(repo, ["--literal-pathspecs", "reset", "-q", hash2, "--", ...sync]);
        await store.withRepoLock(repo, () => {
          const wholeFiles = files.filter((file) => !selection.has(file));
          const partialFiles = files.filter((file) => selection.has(file));
          if (wholeFiles.length) store.removeSessionFiles(repo, wholeFiles);
          if (partialFiles.length) store.removeSessionFiles(repo, partialFiles, conversationId);
          const snapshot = store.getSnapshot(repo);
          for (const file of files) {
            const projected = selection.get(file);
            if (projected && snapshot.files[file]) snapshot.files[file].lines = projected.next;
            else delete snapshot.files[file];
          }
          snapshot.head = hash2;
          store.saveSnapshot(repo, snapshot);
        });
      } catch {
        throw new Error(`\u5DF2\u63D0\u4EA4 ${shortHash}\uFF0C\u540C\u6B65\u6682\u5B58\u533A\u6216\u4F1A\u8BDD\u8BB0\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5 Git \u9762\u677F`);
      }
      return { hash: hash2, shortHash, subject: message.split(/\r?\n/)[0], committedFiles: files };
    }
  };
}

// src/shared/commit-rules.ts
import fs4 from "node:fs";
import os from "node:os";
import path3 from "node:path";

// src/shared/types.ts
var COMMIT_RULE_SOURCES = ["global", "project", "history", "default"];
var GENERATION_MODES = ["auto", "session", "cli", "openai"];
var UI_LOCALES = ["zh", "en"];
function normalizeLocale(raw) {
  return raw === "en" ? "en" : "zh";
}
function isAutoUpdateEnabled(prefs) {
  return prefs.autoUpdate !== false;
}
function getCommitRuleSource(prefs) {
  return prefs.commitRuleSource ?? (prefs.customCommitRules?.trim() ? "global" : "project");
}
var DEFAULT_COMMIT_RULES_TEXT = "\u4F7F\u7528 Conventional Commits\u3002\u9996\u884C\u683C\u5F0F\u4E3A type(scope): subject\u3002";

// src/shared/commit-rules.ts
var RULE_FILE_NAMES = ["AGENTS.md", "GEMINI.md", "CLAUDE.md"];
var RULE_SUBDIRS = [
  { parts: [".agents", "rules"], exts: [".md"] },
  { parts: [".gemini", "rules"], exts: [".md"] },
  { parts: [".cursor", "rules"], exts: [".md", ".mdc"] }
];
var MAX_RULE_EXCERPT_CHARS = 8e3;
var MAX_HISTORY_REFERENCE_COMMITS = 10;
var MAX_HISTORY_BODY_LINES = 6;
var MAX_HISTORY_BODY_CHARS = 300;
var MAX_HISTORY_EXCERPT_CHARS = 3600;
var COMMIT_SECTION_RE = /commit|提交|conventional|gitmoji|git\b|changelog|pr\s*title|语言规则|language|message\s*format|提交格式|提交信息|commit\s*template/i;
var COMMIT_FOCUS_RE = /commit|提交|conventional|gitmoji|message\s*format|提交格式|提交信息|commit\s*template|changelog/i;
var COMMIT_PREVIEW_HEADING_RE = /^#{1,6}[ \t]+[^\r\n]*(?:\b(?:commits?|committing|gitmoji)\b|Git[ \t]*提交|提交[ \t]*(?:信息|消息|说明|规范|规则|格式|模板|约定|要求|指南))/i;
var COMMIT_PREVIEW_LINE_RE = /\b(?:conventional commits?|gitmoji|commit (?:messages?|conventions?|formats?|templates?|rules?))\b|提交(?:信息|消息|说明|规范|规则|格式|模板|约定|要求)/i;
var KNOWN_EN_TYPES = [
  "feat",
  "fix",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
  "add",
  "mod",
  "optm",
  "opt",
  "del",
  "update",
  "remove",
  "delete",
  "hotfix",
  "wip",
  "init",
  "merge",
  "security",
  "deps",
  "release",
  "config"
];
var KNOWN_ZH_TYPES = [
  "\u65B0\u589E",
  "\u4FEE\u590D",
  "\u4F18\u5316",
  "\u91CD\u6784",
  "\u6587\u6863",
  "\u6D4B\u8BD5",
  "\u6837\u5F0F",
  "\u914D\u7F6E",
  "\u6784\u5EFA",
  "\u6742\u9879",
  "\u56DE\u6EDA",
  "\u5220\u9664",
  "\u66F4\u65B0",
  "\u7279\u6027",
  "\u6027\u80FD",
  "\u8C03\u6574",
  "\u53D1\u5E03"
];
var KNOWN_TYPE_SET = /* @__PURE__ */ new Set([
  ...KNOWN_EN_TYPES,
  ...KNOWN_ZH_TYPES
]);
var TYPE_SYNONYMS = {
  feat: ["feat", "feature", "add", "new", "\u65B0\u589E", "\u7279\u6027", "\u529F\u80FD"],
  fix: ["fix", "bugfix", "hotfix", "bug", "\u4FEE\u590D", "\u4FEE\u6B63"],
  docs: ["docs", "doc", "\u6587\u6863"],
  style: ["style", "ui", "\u6837\u5F0F", "\u683C\u5F0F"],
  refactor: ["refactor", "mod", "modify", "update", "improve", "\u91CD\u6784", "\u4FEE\u6539", "\u8C03\u6574", "\u66F4\u65B0", "\u4F18\u5316"],
  perf: ["perf", "optm", "opt", "optimize", "performance", "\u4F18\u5316", "\u6027\u80FD"],
  test: ["test", "tests", "\u6D4B\u8BD5"],
  build: ["build", "\u6784\u5EFA", "\u6253\u5305"],
  ci: ["ci", "ops"],
  chore: ["chore", "config", "misc", "mod", "update", "del", "remove", "\u914D\u7F6E", "\u6742\u9879", "\u66F4\u65B0", "\u5220\u9664"],
  revert: ["revert", "rollback", "\u56DE\u6EDA"]
};
var EMOJI_MAP = {
  feat: "\u2728",
  fix: "\u{1F41B}",
  docs: "\u{1F4DD}",
  style: "\u{1F484}",
  refactor: "\u267B\uFE0F",
  perf: "\u26A1",
  test: "\u2705",
  build: "\u{1F4E6}",
  ci: "\u{1F477}",
  chore: "\u{1F527}",
  revert: "\u23EA"
};
function readIfFile(filePath) {
  try {
    if (fs4.existsSync(filePath) && fs4.statSync(filePath).isFile()) {
      return fs4.readFileSync(filePath, "utf8");
    }
  } catch {
  }
  return null;
}
function extractMarkdownSections(markdown, sectionRe) {
  const chunks = markdown.trim().split(/(?=^#{1,6}[ \t]+)/m);
  const kept = [];
  let activeBranchLevel = null;
  for (const chunk of chunks) {
    const headingMatch = chunk.match(/^(#{1,6})[ \t]+/);
    const level = headingMatch ? headingMatch[1].length : null;
    if (level !== null && activeBranchLevel !== null && level <= activeBranchLevel) {
      activeBranchLevel = null;
    }
    if (activeBranchLevel !== null) {
      kept.push(chunk);
      continue;
    }
    if (sectionRe.test(chunk)) {
      kept.push(chunk);
      if (level !== null) {
        activeBranchLevel = level;
      }
    }
  }
  return kept.join("\n\n").trim();
}
function extractCommitPreview(markdown) {
  const sections = extractMarkdownSections(markdown, COMMIT_PREVIEW_HEADING_RE);
  if (sections) return sections;
  return markdown.split(/\r?\n/).filter((line) => COMMIT_PREVIEW_LINE_RE.test(line)).join("\n").trim();
}
function extractRelevantRuleText(markdown) {
  const trimmed = markdown.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 3e3) return trimmed;
  const focused = extractMarkdownSections(trimmed, COMMIT_SECTION_RE);
  if (focused) {
    return focused.slice(0, 4e3);
  }
  return trimmed.slice(0, 2500);
}
function resolveGitDirSync(repoRoot) {
  const dotGit = path3.join(repoRoot, ".git");
  try {
    if (!fs4.existsSync(dotGit)) return null;
    const st = fs4.statSync(dotGit);
    if (st.isDirectory()) return dotGit;
    if (st.isFile()) {
      const content = fs4.readFileSync(dotGit, "utf8");
      const match = content.match(/^gitdir:\s*(.+)$/im);
      if (match) {
        return path3.resolve(repoRoot, match[1].trim());
      }
    }
  } catch {
  }
  return null;
}
function unquoteGitConfigValue(raw) {
  let val = raw.trim();
  if (val.startsWith('"') && val.endsWith('"') || val.startsWith("'") && val.endsWith("'")) {
    val = val.slice(1, -1);
  } else {
    val = val.replace(/\s+[#;].*$/, "").trim();
  }
  return val;
}
function readGitCommitTemplateSync(repoRoot) {
  const gitDir = resolveGitDirSync(repoRoot);
  if (!gitDir) return null;
  const configContent = readIfFile(path3.join(gitDir, "config"));
  if (!configContent) return null;
  const lines2 = configContent.split(/\r?\n/);
  let inCommitSection = false;
  let templateSetting = null;
  for (const line of lines2) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith(";")) continue;
    const secMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (secMatch) {
      inCommitSection = secMatch[1].trim().toLowerCase() === "commit";
      continue;
    }
    if (inCommitSection) {
      const kvMatch = trimmed.match(/^template\s*=\s*(.+)$/i);
      if (kvMatch) {
        templateSetting = unquoteGitConfigValue(kvMatch[1]);
        break;
      }
    }
  }
  if (!templateSetting) return null;
  const expanded = templateSetting === "~" || templateSetting.startsWith("~/") ? path3.join(os.homedir(), templateSetting.slice(2)) : templateSetting;
  const resolvedPath = path3.isAbsolute(expanded) ? expanded : path3.resolve(repoRoot, expanded);
  const rawTemplate = readIfFile(resolvedPath);
  if (!rawTemplate) return null;
  const cleanedLines = rawTemplate.split(/\r?\n/).filter((l) => !l.trimStart().startsWith("#"));
  const body = cleanedLines.join("\n").trim();
  if (!body) return null;
  return { displayName: "git:commit.template", body };
}
function normalizePlaceholderToken(rawToken) {
  const token = rawToken.trim().toLowerCase();
  if (/^(?:emoji|gitmoji)$/.test(token)) return "<emoji>";
  if (/^(?:type|类型)$/.test(token)) return "<type>";
  if (/^(?:scope|模块|范围|module|optional\s+scope)$/.test(token)) return "<scope>";
  if (/^(?:ticket|issue|jira|task|id|单号|需求号|任务号|issue[_-]?id|ticket[_-]?id)$/.test(token)) {
    return "<ticket>";
  }
  if (/^(?:branch|分支)$/.test(token)) return "<branch>";
  if (/^(?:subject|description|summary|desc|title|msg|message|描述|说明|标题|摘要|简述|内容|简明(?:中文)?描述|提交说明|改动描述)$/.test(
    token
  )) {
    return "<subject>";
  }
  if (/[\/|]/.test(token)) {
    const parts = token.split(/\s*[\/|]\s*/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2 && parts.every((p) => KNOWN_TYPE_SET.has(p))) {
      return "<type>";
    }
  }
  return null;
}
function extractInlineTypesFromToken(rawToken) {
  const trimmed = rawToken.trim();
  if (!/[\/|]/.test(trimmed)) return [];
  const parts = trimmed.split(/\s*[\/|]\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2 && parts.every((p) => KNOWN_TYPE_SET.has(p.toLowerCase()))) {
    return parts;
  }
  return [];
}
function normalizeTemplateLine(rawLine) {
  let line = rawLine.trim();
  if (!line || line.length > 90) return null;
  line = line.replace(/^[`"']+|[`"']+$/g, "").trim();
  if (!line || line.length > 90) return null;
  if (/[。！？]/.test(line) && !/^[【\[<]/.test(line)) return null;
  const inlineTypes = [];
  line = line.replace(/\[\s*(?:optional|可选)\s+(?:scope|模块|范围)\s*\]/gi, "(<scope>)").replace(/\(\s*(?:optional|可选)\s+(?:scope|模块|范围)\s*\)/gi, "(<scope>)").replace(/\[\s*\(\s*<?(?:scope|模块|范围)>?\s*\)\s*\]/gi, "(<scope>)").replace(/<(?:optional[ _-])?scope>\?/gi, "(<scope>)").replace(/\(scope\)\?/gi, "(<scope>)");
  line = line.replace(/<([^<>\n]{1,35})>|\{([^{}\n]{1,35})\}/g, (full, a, b) => {
    const inner = (a ?? b ?? "").trim();
    inlineTypes.push(...extractInlineTypesFromToken(inner));
    return normalizePlaceholderToken(inner) ?? full;
  });
  line = line.replace(/:(emoji|gitmoji):/gi, "<emoji>");
  line = line.replace(/【([^【】\n]{1,35})】/g, (full, inner) => {
    const trimmed = inner.trim();
    if (/^<[a-z]+>$/.test(trimmed)) return full;
    inlineTypes.push(...extractInlineTypesFromToken(trimmed));
    const norm = normalizePlaceholderToken(trimmed);
    return norm ? `\u3010${norm}\u3011` : full;
  });
  line = line.replace(/\[([^\[\]\n]{1,35})\]/g, (full, inner) => {
    const trimmed = inner.trim();
    if (/^<[a-z]+>$/.test(trimmed)) return full;
    inlineTypes.push(...extractInlineTypesFromToken(trimmed));
    const norm = normalizePlaceholderToken(trimmed);
    return norm ? `[${norm}]` : full;
  });
  line = line.replace(/(?<![<\w])(emoji|gitmoji)(?![>\w])/gi, "<emoji>").replace(/(?<![<\w])(type)(?![>\w])/gi, "<type>").replace(/(?<![<\w])(scope)(?![>\w])/gi, "<scope>").replace(/(?<![<\w])(ticket|issue_id|ticket_id)(?![>\w])/gi, "<ticket>").replace(
    /(?<![<\w])(subject|description|summary|desc|title|msg|message)(?![>\w])/gi,
    "<subject>"
  );
  if (/<(?:emoji|type|scope|ticket|branch|subject)>/.test(line)) {
    line = line.replace(
      /(?<!<)(简明(?:中文)?描述|提交说明|改动描述|描述|说明|标题|摘要|简述|内容)(?!>)/g,
      "<subject>"
    ).replace(/(?<!<)(类型)(?!>)/g, "<type>").replace(/(?<!<)(模块|范围)(?!>)/g, "<scope>").replace(/(?<!<)(需求号|任务号|单号)(?!>)/g, "<ticket>").replace(/(?<!<)(分支)(?!>)/g, "<branch>");
  }
  line = line.replace(/ {2,}/g, " ").trim();
  const hasSubject = line.includes("<subject>");
  const hasPrefixSlot = /<(?:type|scope|emoji|ticket|branch)>/.test(line);
  if (!hasSubject || !hasPrefixSlot) return null;
  if (/(?:例如|比如|譬如|\be\.g\.|\bi\.e\.|必填|选填|不能为空|说明如下)/i.test(line)) return null;
  if (/[,，、；]/.test(line)) return null;
  const strippedPlaceholders = line.replace(/<(?:emoji|type|scope|ticket|branch|subject)>/g, "");
  const proseWords = strippedPlaceholders.match(/[a-zA-Z]{3,}/g) ?? [];
  if (proseWords.length > 2) return null;
  const cjkChars = strippedPlaceholders.match(/[\u4e00-\u9fa5]/g) ?? [];
  if (cjkChars.length > 2) return null;
  return { template: line, inlineTypes };
}
function isStandardConventionalTemplate(template) {
  return template === "<type>(<scope>): <subject>" || template === "<type>: <subject>";
}
function isStandardGitmojiTemplate(template) {
  return template === "<emoji> <subject>";
}
function isStandardGitmojiConventionalTemplate(template) {
  return template === "<emoji> <type>(<scope>): <subject>" || template === "<emoji> <type>: <subject>";
}
function extractCandidateTemplate(focusedText, commitTemplateBody) {
  const candidates = [];
  if (commitTemplateBody) {
    const firstNonEmpty = commitTemplateBody.split(/\r?\n/).map((l) => l.trim()).find((l) => l.length > 0);
    if (firstNonEmpty) {
      candidates.push({ line: firstNonEmpty, priority: 3 });
    }
  }
  const fencedRe = /```[^\n]*\r?\n([\s\S]*?)```/g;
  for (const match of focusedText.matchAll(fencedRe)) {
    const blockStart = match.index ?? 0;
    const prefixContext = focusedText.slice(Math.max(0, blockStart - 60), blockStart);
    if (/(?:不要|禁止|避免|错误|反例|instead\s+of|do\s+not|don't|bad|wrong)\s*[:：]?\s*$/i.test(prefixContext)) {
      continue;
    }
    const lines2 = match[1].split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0 && !l.startsWith("#") && !l.startsWith("//"));
    if (lines2.length > 0) {
      candidates.push({ line: lines2[0], priority: 2 });
    }
  }
  const textLines = focusedText.split(/\r?\n/);
  for (const rawLine of textLines) {
    const trimmed = rawLine.trim().replace(/^[-*+]\s+/, "").replace(/^\d+\.\s+/, "");
    const labelMatch = trimmed.match(
      /^(?:commit\s*)?(?:格式|模板|format|template|header|首行(?:格式)?)\s*[:：]\s*(.+)$/i
    );
    if (labelMatch) {
      const idx = trimmed.indexOf(labelMatch[1]);
      const prefix = trimmed.slice(0, idx);
      if (!/(?:不要|禁止|不使用|不用|not\s+)/i.test(prefix)) {
        candidates.push({ line: labelMatch[1], priority: 4 });
      }
    }
    for (const span of trimmed.matchAll(/`([^`\n]{4,90})`/g)) {
      const spanStart = span.index ?? 0;
      const before = trimmed.slice(Math.max(0, spanStart - 18), spanStart);
      if (/(?:不要|禁止|不使用|不用|而非|instead\s+of|not\s+)$/i.test(before)) {
        continue;
      }
      candidates.push({ line: span[1], priority: 1 });
    }
    if (/^(?:[<【\[]|type\s*[:(])/i.test(trimmed)) {
      candidates.push({ line: trimmed, priority: 0 });
    }
  }
  let best = null;
  for (const cand of candidates) {
    const normalized = normalizeTemplateLine(cand.line);
    if (!normalized) continue;
    const isCustom = !isStandardConventionalTemplate(normalized.template) && !isStandardGitmojiTemplate(normalized.template) && !isStandardGitmojiConventionalTemplate(normalized.template);
    const score = cand.priority * 10 + (isCustom ? 3 : 0);
    if (!best || score > best.score) {
      best = {
        template: normalized.template,
        inlineTypes: normalized.inlineTypes,
        score
      };
    }
  }
  return best ? { template: best.template, inlineTypes: best.inlineTypes } : { inlineTypes: [] };
}
function extractAllowedTypes(focusedText, inlineTypes) {
  const found = /* @__PURE__ */ new Map();
  const addType = (raw) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    if (!KNOWN_TYPE_SET.has(lower)) return;
    if (!found.has(lower)) {
      found.set(lower, trimmed);
    }
  };
  for (const t of inlineTypes) {
    addType(t);
  }
  const lines2 = focusedText.split(/\r?\n/);
  for (const line of lines2) {
    for (const m of line.matchAll(/`([a-zA-Z\u4e00-\u9fa5]{2,12})`/g)) {
      addType(m[1]);
    }
    const enumSegments = line.match(
      /(?:[a-zA-Z]{2,10}(?:\s*[\/|、,，]\s*[a-zA-Z]{2,10})+|[\u4e00-\u9fa5]{2}(?:\s*[\/|、]\s*[\u4e00-\u9fa5]{2})+)/g
    );
    if (enumSegments) {
      for (const seg of enumSegments) {
        const items = seg.split(/\s*[\/|、,，]\s*/).map((s) => s.trim());
        const matched = items.filter((it) => KNOWN_TYPE_SET.has(it.toLowerCase()));
        if (matched.length >= 2 && matched.length === items.length) {
          for (const it of matched) addType(it);
        }
      }
    }
    const bulletMatch = line.match(
      /^\s*(?:[-*+]|\|)\s*\*{0,2}[`【\[]?([a-zA-Z]{2,10}|[\u4e00-\u9fa5]{2,4})[`】\]]?\*{0,2}\s*(?:[:：\-–—|]|$)/
    );
    if (bulletMatch) {
      addType(bulletMatch[1]);
    }
  }
  const values = Array.from(found.values());
  return values.length >= 2 ? values : void 0;
}
function parseCommitFormat(focusedText, commitTemplateBody) {
  const { template, inlineTypes } = extractCandidateTemplate(focusedText, commitTemplateBody);
  const allowedTypes = extractAllowedTypes(focusedText, inlineTypes);
  const forbidScopeRe = /不需要\s*scope|省略\s*scope|禁止\s*scope|不带\s*scope|无需\s*scope|不写\s*scope|omit\s+scope|no\s+scope|without\s+scope|do\s+not\s+use\s+scope/i;
  const requireScopeRe = /必须[^\n]{0,8}scope|必填[^\n]{0,8}scope|必选[^\n]{0,8}scope|scope[^\n]{0,8}必填|scope[^\n]{0,8}必选|scope\s+is\s+required|always\s+include\s+scope|must\s+(?:include|have|specify)\s+(?:a\s+)?scope/i;
  const optionalScopeRe = /scope\s*(?:可选|可省略|非必填)|optional\s+scope/i;
  let scopeMode = "optional";
  if (forbidScopeRe.test(focusedText) || template && /<(?:type|emoji)>/.test(template) && !template.includes("<scope>")) {
    scopeMode = "forbidden";
  } else if (requireScopeRe.test(focusedText) || template && template.includes("<scope>") && !optionalScopeRe.test(focusedText) && (!template.includes("<type>") || /[\[【]<scope>[\]】]/.test(template))) {
    scopeMode = "required";
  }
  const singleLineRe = /单行|single[- ]?line|不要[^\n]{0,6}(?:body|正文)|不需要[^\n]{0,6}(?:body|正文)|仅[^\n]{0,4}一行|one[- ]?line|no\s+body/i;
  const bodyMode = singleLineRe.test(focusedText) ? "single-line" : "auto";
  let subjectMaxLength;
  const maxLenMatch = focusedText.match(
    /(?:首行|标题|subject|summary|description|描述|commit(?:\s+message)?)[^\n]{0,20}(?:不超过|最多|限制在?|<=|max(?:imum)?(?:\s+length)?|limit(?:\s+to)?)\s*(\d{2,3})\s*(?:个?字|字符|chars?|characters?)?/i
  ) ?? focusedText.match(
    /(?:不超过|最多|<=|max(?:imum)?|limit)\s*(\d{2,3})\s*(?:个?字|字符|chars?|characters?)/i
  );
  if (maxLenMatch) {
    const parsed = Number.parseInt(maxLenMatch[1], 10);
    if (Number.isFinite(parsed) && parsed >= 20 && parsed <= 120) {
      subjectMaxLength = parsed;
    }
  }
  const lowercaseSubject = /首字母小写|lowercase\s+subject|subject[^\n]{0,12}lowercase|start\s+with\s+lowercase/i.test(
    focusedText
  );
  const requirePeriod = /必须[^\n]{0,6}句号|end\s+with\s+(?:a\s+)?period/i.test(focusedText);
  return {
    ...template ? { template } : {},
    ...allowedTypes ? { allowedTypes } : {},
    scopeMode,
    bodyMode,
    ...subjectMaxLength ? { subjectMaxLength } : {},
    ...lowercaseSubject ? { lowercaseSubject } : {},
    noTrailingPeriod: !requirePeriod
  };
}
var HISTORY_MERGE_SUBJECT_RE = /^Merge\s+(?:branch|pull request|remote-tracking branch|tag)\b/i;
var HISTORY_GITMOJI_CONVENTIONAL_RE = new RegExp("^(\\p{Extended_Pictographic}\\uFE0F?)\\s+([a-zA-Z]{2,12})(?:\\(([^)\\r\\n]{1,30})\\))?!?:\\s+(.+)$", "u");
var HISTORY_CONVENTIONAL_RE = /^([a-zA-Z]{2,12})(?:\(([^)\r\n]{1,30})\))?!?:\s+(.+)$/;
var HISTORY_GITMOJI_RE = new RegExp("^(\\p{Extended_Pictographic}\\uFE0F?)\\s+(.+)$", "u");
var HISTORY_BRACKET_EN_RE = /^\[([^\[\]\r\n]{1,20})\]\s+(.+)$/;
var HISTORY_BRACKET_ZH_RE = /^【([^【】\r\n]{1,20})】\s*(.+)$/;
var HISTORY_TICKET_TAG_RE = /^(?:[A-Z][A-Z0-9]{1,9}-\d+|#\d+)$/;
function stripHistoryBody(rawBody) {
  const cleanedLines = rawBody.split(/\r?\n/).filter((line) => !/^\s*Antigravity-Session:\s*/i.test(line));
  while (cleanedLines.length > 0 && !cleanedLines[0].trim()) cleanedLines.shift();
  while (cleanedLines.length > 0 && !cleanedLines[cleanedLines.length - 1].trim()) cleanedLines.pop();
  if (cleanedLines.length === 0) return "";
  const limitedLines = cleanedLines.slice(0, MAX_HISTORY_BODY_LINES);
  let text = limitedLines.join("\n").trim();
  const truncatedByLines = cleanedLines.length > MAX_HISTORY_BODY_LINES;
  if (text.length > MAX_HISTORY_BODY_CHARS) {
    text = `${text.slice(0, MAX_HISTORY_BODY_CHARS).trimEnd()}...`;
  } else if (truncatedByLines) {
    text = `${text}
...`;
  }
  return text;
}
function selectReferenceCommits(recentCommits) {
  const nonEmpty = recentCommits.map((entry) => ({
    subject: (entry.subject ?? "").trim(),
    body: stripHistoryBody(entry.body ?? ""),
    isMerge: (entry.parents?.length ?? 0) > 1 || HISTORY_MERGE_SUBJECT_RE.test((entry.subject ?? "").trim())
  })).filter((entry) => entry.subject.length > 0);
  const nonMerge = nonEmpty.filter((entry) => !entry.isMerge);
  const pool = nonMerge.length > 0 ? nonMerge : nonEmpty;
  return pool.slice(0, MAX_HISTORY_REFERENCE_COMMITS).map(({ subject, body }) => ({ subject, body }));
}
function formatReferenceCommits(samples) {
  const blocks = [];
  let totalChars = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    const indentedBody = sample.body ? sample.body.split(/\r?\n/).map((line) => `   ${line}`).join("\n") : "";
    const block = indentedBody ? `${i + 1}. ${sample.subject}
${indentedBody}` : `${i + 1}. ${sample.subject}`;
    if (blocks.length > 0 && totalChars + block.length + 1 > MAX_HISTORY_EXCERPT_CHARS) {
      break;
    }
    blocks.push(block);
    totalChars += block.length + 1;
  }
  return { text: blocks.join("\n"), count: blocks.length };
}
function sortedByFrequency(values) {
  const counts = /* @__PURE__ */ new Map();
  for (const raw of values) {
    const key = raw.toLowerCase();
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, { label: raw, count: 1 });
    }
  }
  return Array.from(counts.values()).sort((a, b) => b.count - a.count).map((item) => item.label);
}
function describeHistoryCommitRules(recentCommits) {
  const samples = selectReferenceCommits(recentCommits);
  if (samples.length === 0) {
    return {
      sourceFiles: [],
      source: "history",
      rawExcerpt: `\u5F53\u524D\u4ED3\u5E93\u6682\u65E0\u5386\u53F2\u63D0\u4EA4\u8BB0\u5F55\uFF0C\u56DE\u9000\u4F7F\u7528\u9ED8\u8BA4\u89C4\u5219\uFF1A${DEFAULT_COMMIT_RULES_TEXT}`,
      previewExcerpt: "",
      detectedStyle: "conventional",
      language: "auto",
      allowSessionTrailer: true,
      hints: ["\u5F53\u524D\u4ED3\u5E93\u6682\u65E0\u5386\u53F2\u63D0\u4EA4\uFF0C\u9ED8\u8BA4\u4F7F\u7528 Conventional Commits \u89C4\u8303"],
      parsedFormat: {
        scopeMode: "optional",
        bodyMode: "auto",
        noTrailingPeriod: true
      }
    };
  }
  const classified = samples.map(({ subject }) => {
    const gitmojiConv = subject.match(HISTORY_GITMOJI_CONVENTIONAL_RE);
    if (gitmojiConv && (KNOWN_TYPE_SET.has(gitmojiConv[2].toLowerCase()) || Boolean(gitmojiConv[3]))) {
      return {
        kind: "gitmoji-conventional",
        tag: gitmojiConv[2],
        scope: gitmojiConv[3],
        subjectText: gitmojiConv[4].trim()
      };
    }
    const conv = subject.match(HISTORY_CONVENTIONAL_RE);
    if (conv && (KNOWN_TYPE_SET.has(conv[1].toLowerCase()) || Boolean(conv[2]))) {
      return {
        kind: "conventional",
        tag: conv[1],
        scope: conv[2],
        subjectText: conv[3].trim()
      };
    }
    const gitmoji = subject.match(HISTORY_GITMOJI_RE);
    if (gitmoji) {
      return {
        kind: "gitmoji",
        subjectText: gitmoji[2].trim()
      };
    }
    const bracketEn = subject.match(HISTORY_BRACKET_EN_RE);
    if (bracketEn) {
      return {
        kind: "bracket-en",
        tag: bracketEn[1].trim(),
        subjectText: bracketEn[2].trim()
      };
    }
    const bracketZh = subject.match(HISTORY_BRACKET_ZH_RE);
    if (bracketZh) {
      return {
        kind: "bracket-zh",
        tag: bracketZh[1].trim(),
        subjectText: bracketZh[2].trim()
      };
    }
    return { kind: "freeform", subjectText: subject };
  });
  const styleCounts = /* @__PURE__ */ new Map();
  for (const item of classified) {
    styleCounts.set(item.kind, (styleCounts.get(item.kind) ?? 0) + 1);
  }
  let dominant = "freeform";
  let bestCount = 0;
  for (const kind of ["gitmoji-conventional", "conventional", "gitmoji", "bracket-en", "bracket-zh"]) {
    const count = styleCounts.get(kind) ?? 0;
    if (count > bestCount) {
      bestCount = count;
      dominant = kind;
    }
  }
  const hasDominantPattern = bestCount > 0 && (samples.length === 1 || bestCount >= 2 && bestCount / samples.length >= 0.4);
  const winningKind = hasDominantPattern ? dominant : "freeform";
  const matched = classified.filter((item) => item.kind === winningKind);
  const zhCount = classified.filter((item) => /[\u4e00-\u9fa5]/.test(item.subjectText)).length;
  const enCount = classified.filter(
    (item) => !/[\u4e00-\u9fa5]/.test(item.subjectText) && /[a-zA-Z]/.test(item.subjectText)
  ).length;
  const language = zhCount / samples.length >= 0.5 ? "zh" : zhCount === 0 && enCount > 0 ? "en" : "auto";
  const withBodyCount = samples.filter((s) => s.body.length > 0).length;
  const bodyMode = samples.length >= 3 && withBodyCount === 0 ? "single-line" : "auto";
  const enSubjects = classified.map((item) => item.subjectText).filter((text) => /^[a-zA-Z]/.test(text));
  const lowercaseSubject = language === "en" && enSubjects.length >= 2 && enSubjects.every((text) => /^[a-z]/.test(text));
  let detectedStyle = "freeform";
  let template;
  let scopeMode = "optional";
  let allowedTypes;
  if (winningKind === "conventional" || winningKind === "gitmoji-conventional") {
    detectedStyle = winningKind;
    const withScope = matched.filter((item) => Boolean(item.scope)).length;
    const prefix = winningKind === "gitmoji-conventional" ? "<emoji> " : "";
    if (matched.length >= 2 && withScope === 0) {
      scopeMode = "forbidden";
      template = `${prefix}<type>: <subject>`;
    } else {
      scopeMode = "optional";
      template = `${prefix}<type>(<scope>): <subject>`;
    }
  } else if (winningKind === "gitmoji") {
    detectedStyle = "gitmoji";
    scopeMode = "forbidden";
    template = "<emoji> <subject>";
  } else if (winningKind === "bracket-en" || winningKind === "bracket-zh") {
    detectedStyle = "custom";
    const open = winningKind === "bracket-en" ? "[" : "\u3010";
    const close = winningKind === "bracket-en" ? "]" : "\u3011";
    const sep = winningKind === "bracket-en" ? " " : "";
    const tags = matched.map((item) => item.tag).filter((t) => Boolean(t));
    const allTickets = tags.length > 0 && tags.every((t) => HISTORY_TICKET_TAG_RE.test(t));
    const hasKnownTypeTag = tags.some((t) => KNOWN_TYPE_SET.has(t.toLowerCase()));
    if (allTickets) {
      scopeMode = "forbidden";
      template = `${open}<ticket>${close}${sep}<subject>`;
    } else if (hasKnownTypeTag) {
      scopeMode = "forbidden";
      template = `${open}<type>${close}${sep}<subject>`;
      const uniqueTypes = sortedByFrequency(tags.filter((t) => KNOWN_TYPE_SET.has(t.toLowerCase())));
      if (uniqueTypes.length >= 2) {
        allowedTypes = uniqueTypes;
      }
    } else {
      scopeMode = "required";
      template = `${open}<scope>${close}${sep}<subject>`;
    }
  } else {
    detectedStyle = "freeform";
    scopeMode = "forbidden";
  }
  const parsedFormat = {
    ...template ? { template } : {},
    ...allowedTypes ? { allowedTypes } : {},
    scopeMode,
    bodyMode,
    ...lowercaseSubject ? { lowercaseSubject } : {},
    noTrailingPeriod: true
  };
  const { text: formattedSamples, count: usedCount } = formatReferenceCommits(samples);
  const rawExcerpt = [
    `\u53C2\u8003\u5F53\u524D\u4ED3\u5E93\u6700\u8FD1 ${usedCount} \u6761\u5386\u53F2\u63D0\u4EA4\u7684\u683C\u5F0F\u3001\u524D\u7F00/\u6807\u7B7E\u3001\u8BED\u8A00\u3001\u5355\u884C/\u591A\u884C\u6392\u7248\u4E0E\u9897\u7C92\u5EA6\u751F\u6210\u63D0\u4EA4\u4FE1\u606F\uFF08\u4E0D\u8981\u590D\u5236\u5386\u53F2\u63D0\u4EA4\u7684\u65E7\u5185\u5BB9\u6216 Antigravity-Session \u6EAF\u6E90\u6807\u8BB0\uFF09\uFF1A`,
    "",
    formattedSamples
  ].join("\n");
  const previewExcerpt = formattedSamples;
  const hints = [`\u53C2\u8003\u6700\u8FD1 ${usedCount} \u6761\u5386\u53F2\u63D0\u4EA4`];
  if (parsedFormat.template) {
    hints.push(`\u63A8\u6D4B\u6A21\u677F\uFF1A${parsedFormat.template}`);
  } else if (detectedStyle === "freeform") {
    hints.push("\u98CE\u683C\uFF1A\u81EA\u7531\u683C\u5F0F");
  }
  if (allowedTypes && allowedTypes.length > 0) {
    hints.push(`\u5E38\u89C1\u6807\u7B7E\uFF1A${allowedTypes.slice(0, 5).join("/")}`);
  }
  if (bodyMode === "single-line") {
    hints.push("\u4EC5\u5355\u884C");
  }
  if (language === "zh") {
    hints.push("\u8BED\u8A00\u504F\u597D\uFF1A\u7B80\u4F53\u4E2D\u6587");
  } else if (language === "en") {
    hints.push("\u8BED\u8A00\u504F\u597D\uFF1AEnglish");
  }
  return {
    sourceFiles: [],
    source: "history",
    rawExcerpt,
    previewExcerpt,
    detectedStyle,
    language,
    allowSessionTrailer: true,
    hints,
    parsedFormat
  };
}
function resolveCommitRules(repoRoot, targetFiles, prefs, recentCommits) {
  const source = getCommitRuleSource(prefs);
  const custom = prefs.customCommitRules?.trim();
  if (source === "global" && custom) {
    return describeCommitRules({
      sourceFiles: [],
      combined: custom,
      focusedText: custom,
      previewExcerpt: custom,
      source: "global"
    });
  }
  if (source === "project" && repoRoot) return discoverCommitRules(repoRoot, targetFiles);
  if (source === "history") return describeHistoryCommitRules(recentCommits ?? []);
  return describeCommitRules({
    sourceFiles: [],
    combined: DEFAULT_COMMIT_RULES_TEXT,
    focusedText: DEFAULT_COMMIT_RULES_TEXT,
    previewExcerpt: DEFAULT_COMMIT_RULES_TEXT,
    source: "default"
  });
}
function discoverCommitRules(repoRoot, targetFiles = []) {
  const realRoot = fs4.existsSync(repoRoot) ? fs4.realpathSync(repoRoot) : path3.resolve(repoRoot);
  const candidateDirs = [];
  const seenDirs = /* @__PURE__ */ new Set();
  const addAncestorDirs = (startDir) => {
    let cur = path3.resolve(startDir);
    while (true) {
      if (!seenDirs.has(cur)) {
        seenDirs.add(cur);
        candidateDirs.push(cur);
      }
      if (cur === realRoot) break;
      const parent = path3.dirname(cur);
      if (parent === cur || !parent.startsWith(realRoot)) break;
      cur = parent;
    }
  };
  if (targetFiles.length > 0) {
    for (const f of targetFiles) {
      const abs = path3.isAbsolute(f) ? path3.resolve(f) : path3.resolve(realRoot, f);
      addAncestorDirs(path3.dirname(abs));
    }
  }
  addAncestorDirs(realRoot);
  const orderedDirs = candidateDirs.reverse();
  const sourceFiles = [];
  const excerptChunks = [];
  const previewChunks = [];
  const focusedChunks = [];
  const seenFiles = /* @__PURE__ */ new Set();
  const collectFile = (absPath, opts = {}) => {
    if (seenFiles.has(absPath)) return;
    const content = readIfFile(absPath);
    if (!content) return;
    if (opts.requireCommitKeyword && !COMMIT_FOCUS_RE.test(content)) {
      return;
    }
    seenFiles.add(absPath);
    const rel = path3.relative(realRoot, absPath).replace(/\\/g, "/") || path3.basename(absPath);
    sourceFiles.push(rel);
    const extracted = extractRelevantRuleText(content);
    if (extracted) {
      excerptChunks.push(`### [${rel}]
${extracted}`);
    }
    const preview = extractCommitPreview(content);
    if (preview) {
      previewChunks.push(`### [${rel}]
${preview}`);
    }
    const focused = extractMarkdownSections(content, COMMIT_FOCUS_RE);
    if (focused) {
      focusedChunks.push(focused);
    }
  };
  for (const dir of orderedDirs) {
    for (const fileName of RULE_FILE_NAMES) {
      collectFile(path3.join(dir, fileName));
    }
    for (const { parts, exts } of RULE_SUBDIRS) {
      const rulesDir = path3.join(dir, ...parts);
      try {
        if (fs4.existsSync(rulesDir) && fs4.statSync(rulesDir).isDirectory()) {
          const files = fs4.readdirSync(rulesDir).filter((name) => exts.some((ext) => name.endsWith(ext))).sort();
          for (const name of files) {
            collectFile(path3.join(rulesDir, name));
          }
        }
      } catch {
      }
    }
  }
  collectFile(path3.join(realRoot, ".cursorrules"));
  collectFile(path3.join(realRoot, ".github", "COMMIT_CONVENTION.md"));
  collectFile(path3.join(realRoot, "CONTRIBUTING.md"), { requireCommitKeyword: true });
  const gitTemplate = readGitCommitTemplateSync(realRoot);
  if (gitTemplate) {
    sourceFiles.push(gitTemplate.displayName);
    const templateExcerpt = `### [${gitTemplate.displayName}]
${gitTemplate.body}`;
    excerptChunks.push(templateExcerpt);
    previewChunks.push(templateExcerpt);
  }
  const combined = excerptChunks.join("\n\n").slice(0, MAX_RULE_EXCERPT_CHARS);
  const focusedText = focusedChunks.length > 0 ? focusedChunks.join("\n\n") : combined;
  return describeCommitRules({
    sourceFiles,
    combined,
    focusedText,
    previewExcerpt: previewChunks.join("\n\n").slice(0, MAX_RULE_EXCERPT_CHARS),
    templateBody: gitTemplate?.body,
    source: "project"
  });
}
function describeCommitRules({
  sourceFiles,
  combined,
  focusedText,
  previewExcerpt,
  templateBody,
  source
}) {
  const isCustom = source === "global";
  const parsedFormat = parseCommitFormat(focusedText, templateBody);
  const hasGitmoji = /gitmoji|✨|🐛|📝|♻️|🔧/i.test(focusedText) || Boolean(parsedFormat.template?.includes("<emoji>"));
  const hasConventional = /conventional\s*commits?|feat\s*[:/(]|fix\s*[:/(]|type\(scope\)|<type>|<scope>/i.test(focusedText) || !isCustom && sourceFiles.length === 0;
  let detectedStyle = "conventional";
  const tpl = parsedFormat.template;
  if (tpl && !isStandardConventionalTemplate(tpl) && !isStandardGitmojiTemplate(tpl) && !isStandardGitmojiConventionalTemplate(tpl)) {
    detectedStyle = "custom";
  } else if (tpl && isStandardGitmojiConventionalTemplate(tpl) || hasGitmoji && /conventional/i.test(focusedText) && /<type>|type\(scope\)|feat\s*[:/(]/i.test(focusedText)) {
    detectedStyle = "gitmoji-conventional";
  } else if (hasGitmoji && !/conventional/i.test(focusedText)) {
    detectedStyle = "gitmoji";
  } else if (/freeform|自由格式|不强制.*conventional/i.test(focusedText)) {
    detectedStyle = "freeform";
  } else if (!hasConventional && (isCustom || sourceFiles.length > 0) && /commit/i.test(focusedText)) {
    detectedStyle = "freeform";
  }
  const detectLanguage = (text) => {
    if (/中文|简体中文|Chinese|zh-CN/i.test(text) && !/commit.*english|英文.*commit|always.*english|must\s+be\s+english/i.test(text)) {
      return "zh";
    }
    if (/commit.*english|in\s+english|英文.*提交|使用英文|用英文|must\s+be\s+english|english\s+only/i.test(text)) {
      return "en";
    }
    return "auto";
  };
  let language = detectLanguage(focusedText);
  if (language === "auto" && focusedText !== combined) {
    language = detectLanguage(combined);
  }
  const forbidTrailer = /no\s+trailer|禁止.*trailer|do\s+not\s+add.*Antigravity-Session/i.test(combined) || isCustom && /(?:禁止|不要|不附带|不添加|禁用)\s*(?:添加|附带)?\s*(?:溯源标记|Antigravity-Session)/i.test(combined);
  const hints = [];
  if (isCustom) {
    hints.push("\u4F7F\u7528\u5168\u5C40\u63D0\u4EA4\u89C4\u5219");
  } else if (source === "default") {
    hints.push("\u4F7F\u7528\u9ED8\u8BA4\u63D0\u4EA4\u89C4\u5219");
  } else if (sourceFiles.length === 0) {
    hints.push("\u9879\u76EE\u672A\u53D1\u73B0\u63D0\u4EA4\u89C4\u8303\u6587\u4EF6\uFF0C\u9ED8\u8BA4\u4F7F\u7528 Conventional Commits \u89C4\u8303");
  } else {
    hints.push(`\u5DF2\u8BFB\u53D6\u89C4\u5219\u6587\u4EF6\uFF1A${sourceFiles.join(", ")}`);
  }
  if (parsedFormat.template) {
    hints.push(`\u6A21\u677F\uFF1A${parsedFormat.template}`);
  } else if (detectedStyle === "conventional") {
    hints.push("\u683C\u5F0F\uFF1Atype(scope): subject");
  } else if (detectedStyle === "gitmoji-conventional") {
    hints.push("\u683C\u5F0F\uFF1Aemoji type(scope): subject");
  } else if (detectedStyle === "gitmoji") {
    hints.push("\u683C\u5F0F\uFF1A\u652F\u6301 Gitmoji \u524D\u7F00");
  }
  if (parsedFormat.allowedTypes && parsedFormat.allowedTypes.length > 0) {
    const preview = parsedFormat.allowedTypes.slice(0, 5).join("/");
    const suffix = parsedFormat.allowedTypes.length > 5 ? "..." : "";
    hints.push(`\u7C7B\u578B(${parsedFormat.allowedTypes.length})\uFF1A${preview}${suffix}`);
  }
  if (parsedFormat.scopeMode === "forbidden") {
    hints.push("Scope\uFF1A\u65E0");
  } else if (parsedFormat.scopeMode === "required") {
    hints.push("Scope\uFF1A\u5FC5\u586B");
  }
  if (parsedFormat.bodyMode === "single-line") {
    hints.push("\u4EC5\u5355\u884C");
  }
  if (parsedFormat.subjectMaxLength) {
    hints.push(`\u9996\u884C \u2264 ${parsedFormat.subjectMaxLength} \u5B57`);
  }
  if (language === "zh") {
    hints.push("\u8BED\u8A00\u504F\u597D\uFF1A\u7B80\u4F53\u4E2D\u6587");
  } else if (language === "en") {
    hints.push("\u8BED\u8A00\u504F\u597D\uFF1AEnglish");
  }
  return {
    sourceFiles,
    source,
    rawExcerpt: combined,
    previewExcerpt,
    detectedStyle,
    language,
    allowSessionTrailer: !forbidTrailer,
    hints,
    parsedFormat
  };
}
function inferConventionalType(files, sessionContext) {
  const ctxText = `${sessionContext?.title ?? ""} ${sessionContext?.userInput ?? ""}`.trim();
  if (ctxText) {
    if (/\b(fix|bug|hotfix|patch|repair|resolve|crash|error)\b|修复|解决|修正|bug|崩溃|报错|故障|异常/i.test(ctxText)) {
      return "fix";
    }
    if (/\b(perf|optimize|optimization|speed|latency)\b|性能|优化|提速|加速/i.test(ctxText)) {
      return "perf";
    }
    if (/\b(revert|rollback)\b|回滚|撤销提交/i.test(ctxText)) {
      return "revert";
    }
    if (/\b(test|spec|vitest|jest)\b|测试|单测|用例/i.test(ctxText)) {
      return "test";
    }
    if (/\b(docs?|readme|changelog)\b|文档|说明/i.test(ctxText)) {
      return "docs";
    }
    if (/\b(style|lint|format|prettier|eslint)\b|样式|排版/i.test(ctxText)) {
      return "style";
    }
    if (/\b(refactor|cleanup|simplify|restructure)\b|重构|整理|抽离|简化/i.test(ctxText)) {
      return "refactor";
    }
    if (/\b(build|bundle|compile|deps)\b|构建|打包|依赖/i.test(ctxText)) {
      return "build";
    }
  }
  if (files.length === 0) return "chore";
  const paths = files.map((f) => f.path.toLowerCase());
  if (paths.every((p) => p.endsWith(".md") || p.startsWith("docs/") || p.includes("/docs/"))) {
    return "docs";
  }
  if (paths.every(
    (p) => p.startsWith("test/") || p.startsWith("tests/") || p.includes(".test.") || p.includes(".spec.")
  )) {
    return "test";
  }
  if (paths.every((p) => p.endsWith(".css") || p.endsWith(".scss") || p.endsWith(".less"))) {
    return "style";
  }
  if (paths.every((p) => p.startsWith(".github/workflows/"))) {
    return "ci";
  }
  if (paths.every(
    (p) => p === "package.json" || p === "package-lock.json" || p.endsWith(".config.ts") || p.endsWith(".config.js") || p.startsWith(".github/") || p === ".gitignore"
  )) {
    return "chore";
  }
  if (ctxText && /\b(feat|feature|add|implement|support|create|introduce|upgrade)\b|新增|添加|支持|实现|开发|升级|接入|增加/i.test(
    ctxText
  )) {
    return "feat";
  }
  const hasNewSource = files.some((f) => f.untracked || f.indexStatus === "A");
  if (hasNewSource) return "feat";
  return "refactor";
}
function mapTypeToAllowed(stdType, allowedTypes) {
  if (!allowedTypes || allowedTypes.length === 0) return stdType;
  const exact = allowedTypes.find((t) => t.toLowerCase() === stdType.toLowerCase());
  if (exact) return exact;
  const candidates = TYPE_SYNONYMS[stdType] ?? [];
  for (const syn of candidates) {
    const matched = allowedTypes.find((t) => t.toLowerCase() === syn.toLowerCase());
    if (matched) return matched;
  }
  return allowedTypes[0];
}
function extractScopeSlug(filePath) {
  const parts = filePath.split("/");
  if (parts.length <= 1) return "";
  if (parts[0] === "Assets" && parts[1] === "Scripts" && parts.length >= 4) {
    return parts[2];
  }
  if ((parts[0] === "src" || parts[0] === "packages" || parts[0] === "apps") && parts.length >= 3) {
    return parts[1];
  }
  return parts[0];
}
function inferScope(files, scopeMode = "optional") {
  if (scopeMode === "forbidden") return void 0;
  if (files.length === 0) return scopeMode === "required" ? "core" : void 0;
  const validRe = /^[a-zA-Z0-9_-]+$/;
  const counts = /* @__PURE__ */ new Map();
  for (const f of files) {
    const slug = extractScopeSlug(f.path);
    if (slug && slug.length <= 20 && validRe.test(slug)) {
      counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
  }
  const unique = Array.from(counts.keys());
  if (unique.length === 1) {
    return unique[0];
  }
  if (scopeMode === "required") {
    if (unique.length > 1) {
      let best = unique[0];
      let bestCount = 0;
      for (const [slug, count] of counts.entries()) {
        if (count > bestCount) {
          best = slug;
          bestCount = count;
        }
      }
      return best;
    }
    const base = path3.basename(files[0].path, path3.extname(files[0].path));
    if (base && base.length <= 20 && validRe.test(base)) {
      return base.toLowerCase();
    }
    return "core";
  }
  return void 0;
}
function extractTicketFromBranch(branch) {
  if (!branch) return void 0;
  const jiraMatch = branch.match(/([A-Z][A-Z0-9]{1,9}-\d+)/);
  if (jiraMatch) return jiraMatch[1];
  const prefixedNum = branch.match(/(?:issue|ticket|bug|task)[-_/#]?(\d{1,7})/i);
  if (prefixedNum) return `#${prefixedNum[1]}`;
  const hashNum = branch.match(/#(\d{1,7})/);
  if (hashNum) return `#${hashNum[1]}`;
  return void 0;
}
function renderCommitHeader(template, vars) {
  let out = template;
  if (!vars.scope) {
    out = out.replace(/\(<scope>\)/g, "").replace(/\[<scope>\]\s*/g, "").replace(/【<scope>】\s*/g, "").replace(/<scope>/g, "");
  } else {
    out = out.replace(/<scope>/g, vars.scope);
  }
  out = out.replace(/<emoji>/g, vars.emoji).replace(/<type>/g, vars.type).replace(/<ticket>/g, vars.ticket || "TICKET").replace(/<branch>/g, vars.branch || "main").replace(/<subject>/g, vars.subject);
  return out.replace(/ {2,}/g, " ").trim();
}
function generateRuleBasedDraft(files, ruleInfo, sessionContext) {
  const parsedFormat = ruleInfo.parsedFormat ?? {
    scopeMode: "optional",
    bodyMode: "auto",
    noTrailingPeriod: true
  };
  const stdType = inferConventionalType(files, sessionContext);
  const renderedType = mapTypeToAllowed(stdType, parsedFormat.allowedTypes);
  const scope2 = inferScope(files, parsedFormat.scopeMode);
  const ticket = extractTicketFromBranch(sessionContext?.branch);
  const emoji = EMOJI_MAP[stdType] ?? "\u2728";
  const useZh = ruleInfo.language === "zh" || ruleInfo.language === "auto" && Boolean(sessionContext?.title && /[\u4e00-\u9fa5]/.test(sessionContext.title));
  let subjectText = "";
  const rawContext = (sessionContext?.title || sessionContext?.userInput || "").trim();
  if (rawContext && !rawContext.startsWith("\u4F1A\u8BDD ")) {
    subjectText = rawContext.replace(/\s+/g, " ").slice(0, 72);
  } else if (files.length === 1) {
    const base = path3.basename(files[0].path);
    if (useZh) {
      subjectText = files[0].untracked || files[0].indexStatus === "A" ? `\u65B0\u589E ${base}` : `\u66F4\u65B0 ${base}`;
    } else {
      subjectText = files[0].untracked || files[0].indexStatus === "A" ? `add ${base}` : `update ${base}`;
    }
  } else if (files.length > 1) {
    const preview = files.slice(0, 2).map((f) => path3.basename(f.path)).join(", ");
    if (useZh) {
      subjectText = `\u66F4\u65B0 ${preview} \u7B49 ${files.length} \u4E2A\u6587\u4EF6`;
    } else {
      subjectText = `update ${preview} (${files.length} files)`;
    }
  } else {
    subjectText = useZh ? "\u66F4\u65B0\u9879\u76EE\u53D8\u66F4" : "update project changes";
  }
  if (parsedFormat.noTrailingPeriod !== false) {
    subjectText = subjectText.replace(/[.。;；]+$/g, "").trim();
  }
  if (parsedFormat.lowercaseSubject) {
    subjectText = subjectText.replace(/^[A-Z](?=[a-z\s])/, (c) => c.toLowerCase());
  }
  const effectiveTemplate = parsedFormat.template ?? (ruleInfo.detectedStyle === "conventional" ? "<type>(<scope>): <subject>" : ruleInfo.detectedStyle === "gitmoji-conventional" ? "<emoji> <type>(<scope>): <subject>" : ruleInfo.detectedStyle === "gitmoji" ? "<emoji> <subject>" : "<subject>");
  const vars = {
    emoji,
    type: renderedType,
    scope: scope2,
    ticket,
    branch: sessionContext?.branch,
    subject: subjectText
  };
  let header = renderCommitHeader(effectiveTemplate, vars);
  if (parsedFormat.subjectMaxLength && header.length > parsedFormat.subjectMaxLength) {
    const oneCharLen = renderCommitHeader(effectiveTemplate, { ...vars, subject: "X" }).length;
    const prefixLen = Math.max(0, oneCharLen - 1);
    const avail = Math.max(4, parsedFormat.subjectMaxLength - prefixLen);
    const trimmedSubject = avail > 6 && subjectText.length > avail ? `${subjectText.slice(0, avail - 3).trimEnd()}...` : subjectText.slice(0, avail).trimEnd();
    header = renderCommitHeader(effectiveTemplate, { ...vars, subject: trimmedSubject });
  }
  if (parsedFormat.bodyMode === "single-line" || files.length <= 1) {
    return header;
  }
  const bulletHeader = useZh ? "\u53D8\u66F4\u6587\u4EF6\uFF1A" : "Changed files:";
  const bullets = files.slice(0, 8).map((f) => `- ${f.path}`).join("\n");
  const moreLine = files.length > 8 ? `
- ... (+${files.length - 8})` : "";
  return `${header}

${bulletHeader}
${bullets}${moreLine}`;
}

// src/server/tools.ts
import fs8 from "node:fs";
import path7 from "node:path";

// src/server/openai.ts
function normalizeApiUrl(raw) {
  const url = URL.canParse(raw) ? new URL(raw) : null;
  if (!url || url.username || url.password || url.search || url.hash) {
    throw new Error("\u8BF7\u586B\u5199\u6709\u6548\u7684 API \u5730\u5740\uFF0C\u5730\u5740\u4E2D\u4E0D\u8981\u5305\u542B\u51ED\u636E\u3001\u67E5\u8BE2\u53C2\u6570\u6216\u7247\u6BB5\u3002");
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new Error("\u8FDC\u7A0B API \u8BF7\u4F7F\u7528 HTTPS\u3002\u672C\u673A\u670D\u52A1\u53EF\u4F7F\u7528 http://localhost \u6216 http://127.0.0.1\u3002");
  }
  return url.origin + url.pathname.replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
}
async function chatCompletion(config, prompt, timeoutMs = 4e4) {
  const baseUrl = normalizeApiUrl(config.baseUrl);
  if (!config.model.trim()) throw new Error("\u8BF7\u586B\u5199\u6A21\u578B\u540D\u79F0\u3002");
  const res = await fetch(baseUrl + "/chat/completions", {
    method: "POST",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      ...config.apiKey ? { Authorization: "Bearer " + config.apiKey } : {}
    },
    body: JSON.stringify({ model: config.model, messages: [{ role: "user", content: prompt }], stream: false }),
    signal: AbortSignal.timeout(timeoutMs)
  }).catch((err) => {
    throw new Error(err?.name === "TimeoutError" ? "API \u8BF7\u6C42\u8D85\u65F6" : "API \u8FDE\u63A5\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u5730\u5740\u548C\u7F51\u7EDC");
  });
  if (!res.ok) {
    await res.body?.cancel();
    const hint = [401, 403].includes(res.status) ? "\u8BF7\u68C0\u67E5\u5BC6\u94A5\u548C\u6743\u9650" : res.status === 429 ? "\u8BF7\u68C0\u67E5\u914D\u989D\u6216\u7A0D\u540E\u91CD\u8BD5" : "\u8BF7\u68C0\u67E5\u5730\u5740\u548C\u6A21\u578B\u540D\u79F0";
    throw new Error(`API \u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${res.status}\uFF09\uFF0C${hint}`);
  }
  const data = await res.json().catch(() => null);
  const choice = data?.choices?.[0];
  if (choice?.finish_reason && choice.finish_reason !== "stop" || choice?.message?.refusal || typeof choice?.message?.content !== "string" || !choice.message.content.trim()) {
    throw new Error("API \u672A\u8FD4\u56DE\u5B8C\u6574\u7684 Chat Completions \u6587\u672C");
  }
  return choice.message.content;
}

// src/server/ai-draft.ts
import { execFile } from "node:child_process";
import fs5 from "node:fs";
import os2 from "node:os";
import path4 from "node:path";
import { promisify } from "node:util";

// src/server/conversation.ts
function unwrapConversation(response) {
  return response.conversation ?? response;
}
var cache = /* @__PURE__ */ new Map();
async function fetchConversationInfo(conversationId) {
  if (!conversationId || conversationId === "unassigned") return {};
  const cached = cache.get(conversationId);
  if (cached && cached.expiresAt > Date.now()) return cached;
  const address = process.env.ANTIGRAVITY_LS_ADDRESS?.trim();
  const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN?.trim();
  if (!address || !csrfToken) return {};
  try {
    const res = await fetch(
      `http://${address}/product.v1.ConversationService/GetConversation`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Connect-Protocol-Version": "1",
          "x-antigravity-csrf-token": csrfToken
        },
        body: JSON.stringify({ conversationId }),
        signal: AbortSignal.timeout(800)
      }
    );
    if (!res.ok) return {};
    const json = await res.json();
    const conv = unwrapConversation(json);
    if (conv.id && conv.id !== conversationId) return {};
    const info = {
      title: conv.annotations?.title?.trim() || conv.state?.summary?.trim() || void 0,
      projectId: conv.metadata?.projectId?.trim()
    };
    cache.set(conversationId, { ...info, expiresAt: Date.now() + 3e4 });
    return info;
  } catch {
    return {};
  }
}
async function fetchConversationTitle(conversationId) {
  return (await fetchConversationInfo(conversationId)).title;
}

// src/server/ai-draft.ts
var DEFAULT_POLL_INTERVAL_MS = 350;
var DEFAULT_MAX_WAIT_MS = 45e3;
var DEFAULT_GEMINI_MODEL = "gemini-2.5-flash-lite";
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function cleanModelCommitOutput(raw) {
  let text = raw.trim();
  if (!text) return "";
  text = text.replace(/^(?:commit\s*message\s*[:：]\s*\r?\n+)/i, "").trim();
  const fenceMatch = text.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }
  return text;
}
function buildCommitPrompt(req) {
  const filePreview = req.files.length > 0 ? req.files.slice(0, 40).join(", ") + (req.files.length > 40 ? ` ...(+${req.files.length - 40})` : "") : "(\u5168\u90E8\u5DF2\u6682\u5B58\u6216\u5DE5\u4F5C\u533A\u66F4\u6539)";
  const ruleText = req.commitRules.rawExcerpt.trim() ? req.commitRules.rawExcerpt.trim() : "\u672A\u53D1\u73B0\u9879\u76EE AGENTS.md\uFF0C\u9ED8\u8BA4\u4F7F\u7528 Conventional Commits\uFF08\u683C\u5F0F\uFF1A<type>(<scope>): <subject>\uFF09\u4E0E\u7B80\u4F53\u4E2D\u6587\u63CF\u8FF0\u3002";
  return [
    "\u8BF7\u6839\u636E\u4EE5\u4E0B\u4ED3\u5E93\u4FE1\u606F\u4E0E Git Diff\uFF0C\u751F\u6210\u4E00\u6761\u9AD8\u8D28\u91CF\u7684 Git Commit Message\u3002",
    "\u8981\u6C42\uFF1A",
    req.commitRules.source === "history" ? "1. \u4E25\u683C\u53C2\u8003\u4E0B\u65B9\u63D0\u4F9B\u7684\u5386\u53F2\u63D0\u4EA4\u8BB0\u5F55\uFF0C\u6A21\u4EFF\u5176\u683C\u5F0F\uFF08\u524D\u7F00\u3001\u6807\u7B7E/type\u3001scope\u3001emoji\u3001\u5927\u5C0F\u5199\u3001\u8BED\u8A00\u3001\u5355\u884C/\u591A\u884C\u7ED3\u6784\u4E0E\u98CE\u683C\uFF09\u751F\u6210\u672C\u6B21\u63D0\u4EA4\u4FE1\u606F\u3002" : "1. \u4E25\u683C\u9075\u5B88\u4E0B\u65B9\u63D0\u4F9B\u7684\u9879\u76EE\u89C4\u8303\uFF08\u683C\u5F0F\u3001type\u3001scope\u3001\u8BED\u8A00\u3001\u957F\u5EA6\u8981\u6C42\uFF09\u3002",
    req.commitRules.source === "global" ? "2. \u5168\u5C40\u89C4\u5219\u51B3\u5B9A\u63D0\u4EA4\u4FE1\u606F\u7684\u683C\u5F0F\u3002\u672A\u6307\u5B9A\u683C\u5F0F\u7EC6\u8282\u65F6\uFF0C\u9996\u884C\u7B80\u6D01\u6982\u62EC\u6838\u5FC3\u6539\u52A8\u3002" : req.commitRules.source === "history" ? "2. \u4E0E\u5386\u53F2\u63D0\u4EA4\u4FDD\u6301\u4E00\u81F4\u7684\u8BE6\u7565\u7A0B\u5EA6\u4E0E\u6392\u7248\u7ED3\u6784\uFF1B\u82E5\u5386\u53F2\u63D0\u4EA4\u591A\u4E3A\u5355\u884C\u5219\u4EC5\u8F93\u51FA\u5355\u884C\uFF0C\u4E0D\u8981\u7167\u6284\u5386\u53F2\u63D0\u4EA4\u4E2D\u7684\u65E7\u5185\u5BB9\u6216 Antigravity-Session \u6807\u8BB0\u3002" : "2. \u9996\u884C\u7B80\u6D01\u51C6\u786E\u6982\u62EC\u6838\u5FC3\u6539\u52A8\uFF1B\u82E5\u6539\u52A8\u8F83\u591A\uFF0C\u7A7A\u4E00\u884C\u540E\u7528 `- ` \u5217\u51FA 2~4 \u6761\u5173\u952E\u53D8\u66F4\u70B9\u3002",
    "3. \u4E0D\u8981\u8C03\u7528\u4EFB\u4F55\u5DE5\u5177\uFF0C\u4E0D\u8981\u8BFB\u53D6\u989D\u5916\u6587\u4EF6\uFF0C\u4E0D\u8981\u8F93\u51FA\u4EFB\u4F55\u89E3\u91CA\u6216 Markdown \u4EE3\u7801\u5757\u56F4\u680F\uFF0C\u76F4\u63A5\u8F93\u51FA\u6700\u7EC8 commit message \u7EAF\u6587\u672C\u3002",
    "",
    `\u4ED3\u5E93\uFF1A${path4.basename(req.repoRoot)} (\u5206\u652F\uFF1A${req.branch})`,
    ...req.sessionTitle ? [`\u5173\u8054\u4EFB\u52A1/\u4F1A\u8BDD\uFF1A${req.sessionTitle}`] : [],
    `\u76EE\u6807\u6587\u4EF6 (${req.files.length})\uFF1A${filePreview}`,
    "",
    req.commitRules.source === "history" ? "## \u53C2\u8003\u7684\u5386\u53F2\u63D0\u4EA4" : "## \u751F\u6548\u7684\u63D0\u4EA4\u89C4\u5219",
    ruleText,
    "",
    "## Git Diff",
    req.diff || "(\u65E0\u6587\u672C diff)"
  ].join("\n");
}
function readTranscriptContent(appDataDir, conversationId) {
  const logsDir = path4.join(appDataDir, "brain", conversationId, ".system_generated", "logs");
  const compactPath = path4.join(logsDir, "transcript.jsonl");
  const fullPath = path4.join(logsDir, "transcript_full.jsonl");
  if (!fs5.existsSync(compactPath)) {
    return null;
  }
  const lines2 = fs5.readFileSync(compactPath, "utf8").split(/\r?\n/).filter((l) => l.trim().length > 0);
  let targetRow = null;
  for (let i = lines2.length - 1; i >= 0; i -= 1) {
    try {
      const row = JSON.parse(lines2[i]);
      if (row.source === "MODEL" && typeof row.content === "string" && row.content.trim()) {
        targetRow = row;
        break;
      }
    } catch {
    }
  }
  if (!targetRow) return null;
  if (Array.isArray(targetRow.truncated_fields) && targetRow.truncated_fields.includes("content") && typeof targetRow.step_index === "number" && fs5.existsSync(fullPath)) {
    const fullLines = fs5.readFileSync(fullPath, "utf8").split(/\r?\n/).filter((l) => l.trim().length > 0);
    for (let i = fullLines.length - 1; i >= 0; i -= 1) {
      try {
        const fullRow = JSON.parse(fullLines[i]);
        if (fullRow.step_index === targetRow.step_index && typeof fullRow.content === "string") {
          return fullRow.content;
        }
      } catch {
      }
    }
  }
  return targetRow.content ?? null;
}
async function callConversationService(address, csrfToken, method, body, timeoutMs = 5e3) {
  const res = await fetch(`http://${address}/product.v1.ConversationService/${method}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Connect-Protocol-Version": "1",
      "x-antigravity-csrf-token": csrfToken
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`ConversationService/${method} HTTP ${res.status}: ${errText}`);
  }
  return await res.json();
}
async function generateViaAntigravityLs(prompt, deps) {
  const address = (deps.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS)?.trim();
  const csrfToken = (deps.csrfToken ?? process.env.ANTIGRAVITY_CSRF_TOKEN)?.trim();
  if (!address || !csrfToken) return null;
  const appDataDir = deps.appDataDir ?? process.env.ANTIGRAVITY_APP_DATA_DIR ?? path4.join(os2.homedir(), ".gemini", "antigravity");
  const pollInterval = deps.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const maxWait = deps.maxWaitMs ?? DEFAULT_MAX_WAIT_MS;
  let conversationId;
  try {
    const created = await callConversationService(
      address,
      csrfToken,
      "CreateConversation",
      {
        title: "[agy-git] commit draft",
        model: "flash_lite",
        tags: ["agy-git-internal"],
        prompt: [{ text: prompt }]
      },
      8e3
    );
    conversationId = unwrapConversation(created).id;
    if (!conversationId) {
      throw new Error("CreateConversation \u672A\u8FD4\u56DE conversation.id");
    }
    const deadline = Date.now() + maxWait;
    let idleSince;
    while (Date.now() < deadline) {
      await sleep(pollInterval);
      const stateRes = await callConversationService(
        address,
        csrfToken,
        "GetConversation",
        { conversationId },
        3e3
      );
      const conv = unwrapConversation(stateRes);
      if (conv.id && conv.id !== conversationId) throw new Error("\u540E\u53F0\u4F1A\u8BDD ID \u4E0D\u5339\u914D");
      const runState = conv.state?.runState;
      if (runState === "RUN_STATE_RUNNING") {
        idleSince = void 0;
        continue;
      }
      if (runState === "RUN_STATE_CANCELLING") throw new Error("\u540E\u53F0\u751F\u6210\u5DF2\u53D6\u6D88");
      if (runState !== "RUN_STATE_IDLE") throw new Error("\u65E0\u6CD5\u8BC6\u522B\u540E\u53F0\u4F1A\u8BDD\u72B6\u6001\uFF0C\u8BF7\u68C0\u67E5 Antigravity \u7248\u672C");
      idleSince ??= Date.now();
      const cleaned = cleanModelCommitOutput(readTranscriptContent(appDataDir, conversationId) ?? "");
      if (cleaned) return { ok: true, message: cleaned, model: "flash_lite", provider: "antigravity-ls" };
      if (Date.now() - idleSince >= 2500) break;
    }
    throw new Error(idleSince === void 0 ? "\u540E\u53F0\u6A21\u578B\u751F\u6210\u8D85\u65F6" : "\u540E\u53F0\u4F1A\u8BDD\u672A\u8FD4\u56DE\u6709\u6548 commit \u6587\u672C");
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : String(err)
    };
  } finally {
    if (conversationId) {
      await callConversationService(
        address,
        csrfToken,
        "DeleteConversation",
        { conversationId },
        2500
      ).catch(() => void 0);
    }
  }
}
async function generateViaGeminiApi(prompt, deps) {
  const apiKey = (deps.geminiApiKey ?? process.env.GEMINI_API_KEY)?.trim();
  if (!apiKey) return null;
  const model = (deps.geminiModel ?? process.env.AGY_GIT_MODEL)?.trim() || DEFAULT_GEMINI_MODEL;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2 }
        }),
        signal: AbortSignal.timeout(25e3)
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini API HTTP ${res.status}: ${errText}`);
    }
    const json = await res.json();
    const rawText = (json.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    const cleaned = cleanModelCommitOutput(rawText);
    if (!cleaned) {
      throw new Error("Gemini API \u8FD4\u56DE\u5185\u5BB9\u4E3A\u7A7A");
    }
    return {
      ok: true,
      message: cleaned,
      model,
      provider: "gemini-api"
    };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : String(err)
    };
  }
}
async function generateViaCli(prompt, deps) {
  const cli = deps.cliPath ?? [
    path4.join(os2.homedir(), ".gemini", "bin", "agy"),
    path4.join(os2.homedir(), ".local", "bin", "agy")
  ].find((file) => fs5.existsSync(file)) ?? "agy";
  const cwd = await fs5.promises.mkdtemp(path4.join(os2.tmpdir(), "agy-git-draft-"));
  try {
    const env = { ...process.env, PWD: cwd };
    for (const key of Object.keys(env)) {
      if (key.startsWith("ANTIGRAVITY_")) delete env[key];
    }
    const run = promisify(execFile)(cli, [
      ...deps.cliModel ? ["--model", deps.cliModel] : [],
      "--disable-slash-commands",
      "--input-format",
      "stream-json",
      "--output-format",
      "stream-json",
      "--print-timeout",
      "40s",
      "--print",
      ""
    ], { cwd, env, timeout: deps.maxWaitMs ?? DEFAULT_MAX_WAIT_MS, killSignal: "SIGKILL" });
    run.child.stdin?.on("error", () => {
    }).end(
      JSON.stringify({ event: "user", message: { role: "user", content: prompt } }) + "\n"
    );
    const { stdout } = await run;
    for (const line of stdout.trim().split(/\r?\n/).reverse()) {
      const { event, result } = JSON.parse(line);
      if (event !== "result") continue;
      if (result?.status === "SUCCESS" && typeof result.response === "string") {
        const message = cleanModelCommitOutput(result.response);
        if (message) return { ok: true, message, model: deps.cliModel || "agy CLI", provider: "agy-cli" };
      }
      break;
    }
    return { ok: false, reason: "agy CLI \u672A\u8FD4\u56DE\u6709\u6548\u7684\u63D0\u4EA4\u4FE1\u606F" };
  } catch (err) {
    const missing = err.code === "ENOENT";
    return { ok: false, reason: missing ? "\u672A\u627E\u5230 agy CLI" : "agy CLI \u751F\u6210\u5931\u8D25\u6216\u8D85\u65F6\uFF0C\u8BF7\u68C0\u67E5\u767B\u5F55\u72B6\u6001" };
  } finally {
    await fs5.promises.rm(cwd, { recursive: true, force: true });
  }
}
async function generateAiCommitDraft(req, deps = {}) {
  const prompt = buildCommitPrompt(req);
  if (deps.mode === "session") return { ok: false, reason: "\u8BF7\u4ECE\u5F53\u524D\u4F1A\u8BDD\u4FA7\u680F\u751F\u6210\u8349\u7A3F" };
  if (deps.mode === "cli") return generateViaCli(prompt, deps);
  if (deps.mode === "openai") {
    if (!deps.openai) return { ok: false, reason: "\u8BF7\u5148\u914D\u7F6E\u517C\u5BB9 OpenAI \u7684 API" };
    try {
      const message = cleanModelCommitOutput(await chatCompletion(deps.openai, prompt, deps.maxWaitMs));
      if (!message) throw new Error("API \u8FD4\u56DE\u7684\u63D0\u4EA4\u4FE1\u606F\u4E3A\u7A7A");
      return { ok: true, message, model: deps.openai.model, provider: "openai" };
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : "API \u8BF7\u6C42\u5931\u8D25" };
    }
  }
  const lsResult = await generateViaAntigravityLs(prompt, deps);
  if (lsResult?.ok) return lsResult;
  const apiResult = await generateViaGeminiApi(prompt, deps);
  if (apiResult?.ok) return apiResult;
  return apiResult ?? lsResult ?? generateViaCli(prompt, deps);
}

// src/server/workspace.ts
import { execFile as execFile2 } from "node:child_process";
import fs6 from "node:fs";
import { promisify as promisify2 } from "node:util";
import os3 from "node:os";
import path5 from "node:path";
import { fileURLToPath } from "node:url";
function decodeFileUri(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("file://")) {
    try {
      return fileURLToPath(trimmed);
    } catch {
      return null;
    }
  }
  return path5.isAbsolute(trimmed) ? trimmed : null;
}
function projectFolders(projectId) {
  if (projectId === "outside-of-project") return [];
  if (!/^[a-zA-Z0-9_-]+$/.test(projectId)) return void 0;
  const file = path5.join(os3.homedir(), ".gemini", "config", "projects", projectId + ".json");
  try {
    const project = JSON.parse(fs6.readFileSync(file, "utf8"));
    if (project.id !== projectId) return void 0;
    if (project.sidecar) return [];
    const folders = [];
    for (const resource of project.projectResources?.resources ?? []) {
      const uri = resource.gitFolder?.folderUri ?? resource.localFolder?.folderUri;
      const folder = typeof uri === "string" && decodeFileUri(uri);
      if (folder) folders.push(folder);
    }
    return folders;
  } catch {
    return void 0;
  }
}
async function conversationWorkspace(conversationId) {
  const dir = process.env.ANTIGRAVITY_APP_DATA_DIR;
  if (!dir || !path5.isAbsolute(dir) || !/^[a-zA-Z0-9_-]+$/.test(conversationId)) return;
  const file = path5.join(dir, "conversation_summaries.db");
  if (!fs6.existsSync(file)) return;
  const sql = "SELECT workspace_uris, project_id FROM conversation_summaries WHERE conversation_id = ";
  try {
    let row;
    const sqlite = await import("node:sqlite").catch(() => null);
    if (sqlite) {
      const db = new sqlite.DatabaseSync(file, { readOnly: true });
      try {
        row = db.prepare(sql + "?").get(conversationId);
      } finally {
        db.close();
      }
    } else {
      const { stdout } = await promisify2(execFile2)("sqlite3", [
        "-init",
        "/dev/null",
        "-readonly",
        "-json",
        file,
        sql + "'" + conversationId + "'"
      ], { timeout: 500, maxBuffer: 64 * 1024 });
      row = JSON.parse(stdout)[0];
    }
    if (!row) return;
    const uris = JSON.parse(row.workspace_uris || "[]");
    if (!Array.isArray(uris)) return;
    const folders = uris.filter((uri) => typeof uri === "string").map(decodeFileUri).filter((folder) => !!folder);
    return { folders, projectId: row.project_id?.trim() };
  } catch {
    return void 0;
  }
}
function lastViewedConversationId() {
  const base = process.env.ANTIGRAVITY_APP_DATA_DIR;
  if (!base || !path5.isAbsolute(base)) return;
  const dir = path5.join(base, "annotations");
  try {
    const files = fs6.readdirSync(dir).filter((name) => /^[a-f0-9-]{36}\.pbtxt$/i.test(name)).map((name) => ({ name, mtime: fs6.statSync(path5.join(dir, name)).mtimeMs })).sort((a, b) => b.mtime - a.mtime);
    let best;
    for (const { name, mtime } of files.slice(0, 12)) {
      if (best && mtime < best.time - 1e3) break;
      const file = path5.join(dir, name);
      if (!fs6.lstatSync(file).isFile()) continue;
      const text = fs6.readFileSync(file, "utf8");
      const view = /\blast_user_view_time\s*:\s*\{([^}]*)\}/.exec(text)?.[1];
      if (!view) continue;
      const seconds = Number(/\bseconds\s*:\s*(\d+)/.exec(view)?.[1]);
      const nanos = Number(/\bnanos\s*:\s*(\d+)/.exec(view)?.[1] ?? 0);
      const time = seconds * 1e3 + nanos / 1e6;
      if (time > (best?.time ?? 0) && time <= Date.now() + 6e4) {
        best = { id: path5.basename(name, ".pbtxt"), time };
      }
    }
    return best?.id;
  } catch {
    return void 0;
  }
}

// src/server/updater.ts
import crypto from "node:crypto";
import { execFile as execFile3 } from "node:child_process";
import fs7 from "node:fs";
import os4 from "node:os";
import path6 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
import { promisify as promisify3 } from "node:util";
var execFileAsync = promisify3(execFile3);
var DEFAULT_REPO_SLUG = "lfzl000/agy-git";
var DEFAULT_API_BASE = "https://api.github.com";
var UPDATE_CHECK_COOLDOWN_MS = 6 * 60 * 60 * 1e3;
var FETCH_TIMEOUT_MS = 12e3;
var DOWNLOAD_TIMEOUT_MS = 12e4;
var GIT_TIMEOUT_MS = 3e4;
var BUILD_TIMEOUT_MS = 18e4;
var MAX_DOWNLOAD_BYTES = 100 * 1024 * 1024;
var MAX_RELEASE_NOTES_CHARS = 600;
var RUNTIME_ENTRIES = [
  "plugin.json",
  "mcp_config.json",
  "hooks.json",
  "README.md",
  "README.zh-CN.md",
  "LICENSE",
  "assets",
  "bin",
  "dist",
  "rules",
  "skills",
  "sidecars"
];
var REQUIRED_BUILD_ARTIFACTS = [
  "dist/server.mjs",
  "dist/hook.mjs",
  "dist/app.html",
  "dist/overview.mjs"
];
var inFlightApplies = /* @__PURE__ */ new Map();
function resolvePluginRoot(overrideRoot) {
  const raw = overrideRoot?.trim() || process.env.AGY_GIT_PLUGIN_ROOT?.trim() || path6.resolve(path6.dirname(fileURLToPath2(import.meta.url)), "..");
  try {
    return fs7.realpathSync(raw);
  } catch {
    return path6.resolve(raw);
  }
}
function normalizeVersion(raw) {
  return raw.trim().replace(/^[vV]/, "");
}
function parseSemver(raw) {
  const cleaned = normalizeVersion(raw).split("+")[0] ?? "";
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(cleaned);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split(".") : []
  };
}
function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;
  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;
  if (pa.prerelease.length === 0 && pb.prerelease.length === 0) return 0;
  if (pa.prerelease.length === 0) return 1;
  if (pb.prerelease.length === 0) return -1;
  const len = Math.max(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < len; i += 1) {
    const ia = pa.prerelease[i];
    const ib = pb.prerelease[i];
    if (ia === void 0) return -1;
    if (ib === void 0) return 1;
    const na = /^\d+$/.test(ia) ? Number(ia) : null;
    const nb = /^\d+$/.test(ib) ? Number(ib) : null;
    if (na !== null && nb !== null) {
      if (na !== nb) return na > nb ? 1 : -1;
    } else if (na !== null) {
      return -1;
    } else if (nb !== null) {
      return 1;
    } else if (ia !== ib) {
      return ia > ib ? 1 : -1;
    }
  }
  return 0;
}
function parseGitHubSlug(remoteUrl) {
  if (!remoteUrl) return null;
  const trimmed = remoteUrl.trim();
  const match = /github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/i.exec(trimmed);
  return match?.[1] ?? null;
}
function readJsonFile(filePath) {
  try {
    if (!fs7.existsSync(filePath)) return null;
    return JSON.parse(fs7.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}
function readLocalVersion(pluginRoot) {
  const pluginJson = readJsonFile(path6.join(pluginRoot, "plugin.json"));
  if (pluginJson?.version?.trim()) return normalizeVersion(pluginJson.version);
  const pkgJson = readJsonFile(path6.join(pluginRoot, "package.json"));
  if (pkgJson?.version?.trim()) return normalizeVersion(pkgJson.version);
  return "0.3.0";
}
function fileSha256(filePath) {
  try {
    if (!fs7.existsSync(filePath)) return null;
    return crypto.createHash("sha256").update(fs7.readFileSync(filePath)).digest("hex");
  } catch {
    return null;
  }
}
function sanitizeReleaseNotes(raw) {
  if (!raw) return void 0;
  const cleaned = raw.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return void 0;
  if (cleaned.length <= MAX_RELEASE_NOTES_CHARS) return cleaned;
  return `${cleaned.slice(0, MAX_RELEASE_NOTES_CHARS - 1).trimEnd()}\u2026`;
}
async function runGit2(cwd, args, timeoutMs = GIT_TIMEOUT_MS) {
  const { stdout } = await execFileAsync(
    "git",
    ["-c", "core.quotepath=false", ...args],
    {
      cwd,
      timeout: timeoutMs,
      maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, LC_ALL: "C", GIT_TERMINAL_PROMPT: "0" }
    }
  );
  return stdout.trim();
}
async function runGitOptional(cwd, args, timeoutMs = GIT_TIMEOUT_MS) {
  try {
    return await runGit2(cwd, args, timeoutMs);
  } catch {
    return null;
  }
}
async function resolveDefaultBranch(repoRoot) {
  const symref = await runGitOptional(repoRoot, ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"]);
  if (symref && symref.startsWith("origin/")) {
    return symref.slice("origin/".length);
  }
  if (await runGitOptional(repoRoot, ["rev-parse", "--verify", "refs/remotes/origin/main"])) {
    return "main";
  }
  if (await runGitOptional(repoRoot, ["rev-parse", "--verify", "refs/remotes/origin/master"])) {
    return "master";
  }
  const current = await runGitOptional(repoRoot, ["symbolic-ref", "--short", "HEAD"]);
  return current || "main";
}
async function inspectLocalInstall(options = {}) {
  const pluginRoot = resolvePluginRoot(options.pluginRoot);
  const version = readLocalVersion(pluginRoot);
  const envSlug = process.env.AGY_GIT_UPDATE_REPO?.trim();
  let isGitRepo = false;
  if (fs7.existsSync(path6.join(pluginRoot, ".git"))) {
    const toplevel = await runGitOptional(pluginRoot, ["rev-parse", "--show-toplevel"]);
    if (toplevel) {
      try {
        isGitRepo = fs7.realpathSync(toplevel) === pluginRoot;
      } catch {
        isGitRepo = path6.resolve(toplevel) === pluginRoot;
      }
    }
  }
  if (isGitRepo) {
    const [commitFull2, branch, statusOut, remoteUrl, defaultBranch] = await Promise.all([
      runGitOptional(pluginRoot, ["rev-parse", "HEAD"]),
      runGitOptional(pluginRoot, ["symbolic-ref", "--short", "HEAD"]),
      runGitOptional(pluginRoot, ["status", "--porcelain"]),
      runGitOptional(pluginRoot, ["remote", "get-url", "origin"]),
      resolveDefaultBranch(pluginRoot)
    ]);
    return {
      pluginRoot,
      installMode: "git",
      version,
      commitFull: commitFull2 ?? void 0,
      commitShort: commitFull2 ? commitFull2.slice(0, 7) : void 0,
      branch: branch ?? void 0,
      defaultBranch,
      dirty: Boolean(statusOut && statusOut.length > 0),
      detached: !branch,
      repoSlug: options.repoSlug?.trim() || envSlug || parseGitHubSlug(remoteUrl ?? void 0) || DEFAULT_REPO_SLUG
    };
  }
  const meta = readJsonFile(path6.join(pluginRoot, ".install-meta.json"));
  const commitFull = meta?.commit?.trim() || void 0;
  return {
    pluginRoot,
    installMode: "copy",
    version,
    commitFull,
    commitShort: commitFull ? commitFull.slice(0, 7) : void 0,
    repoSlug: options.repoSlug?.trim() || envSlug || DEFAULT_REPO_SLUG
  };
}
function getApiBase(options) {
  return (options.apiBase?.trim() || process.env.AGY_GIT_UPDATE_API_BASE?.trim() || DEFAULT_API_BASE).replace(/\/+$/, "");
}
function buildApiHeaders(version) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": `agy-git/${version}`
  };
  const token = process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}
function isAllowedDownloadUrl(rawUrl, apiBase) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol === "https:") return true;
  if (parsed.protocol === "http:") {
    try {
      const base = new URL(apiBase);
      const isLocal = base.hostname === "127.0.0.1" || base.hostname === "localhost";
      return isLocal && parsed.origin === base.origin;
    } catch {
      return false;
    }
  }
  return false;
}
async function fetchJson(url, version, fetchImpl, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      headers: buildApiHeaders(version),
      signal: controller.signal
    });
    if (res.status === 404) return { status: 404, data: null };
    if (!res.ok) {
      return { status: res.status, data: null, error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    return { status: res.status, data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { status: 0, data: null, error: msg };
  } finally {
    clearTimeout(timer);
  }
}
function evaluateGitSafety(local, aheadCount) {
  if (local.dirty) return { canAutoUpdate: false, skipReason: "dirty_worktree" };
  if (local.detached) return { canAutoUpdate: false, skipReason: "detached_head" };
  if (local.defaultBranch && local.branch && local.branch !== local.defaultBranch) {
    return { canAutoUpdate: false, skipReason: "non_default_branch" };
  }
  if (aheadCount > 0) return { canAutoUpdate: false, skipReason: "diverged" };
  return { canAutoUpdate: true };
}
function pickReleaseDownloadUrl(release) {
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const prebuilt = assets.find(
    (asset) => typeof asset.name === "string" && typeof asset.browser_download_url === "string" && /\.(tar\.gz|tgz)$/i.test(asset.name)
  );
  return prebuilt?.browser_download_url || release.tarball_url || void 0;
}
async function inspectGitRemoteBranch(local, nowIso) {
  await runGit2(local.pluginRoot, ["fetch", "--quiet", "origin"], GIT_TIMEOUT_MS);
  const defaultBranch = await resolveDefaultBranch(local.pluginRoot);
  const targetRef = `origin/${defaultBranch}`;
  const verified = await runGitOptional(local.pluginRoot, ["rev-parse", "--verify", targetRef]);
  if (!verified) {
    throw new Error(`\u8FDC\u7AEF\u5206\u652F ${targetRef} \u4E0D\u5B58\u5728`);
  }
  const countsRaw = await runGit2(local.pluginRoot, ["rev-list", "--left-right", "--count", `HEAD...${targetRef}`]);
  const [aheadStr = "0", behindStr = "0"] = countsRaw.split(/\s+/);
  const ahead = Number.parseInt(aheadStr, 10) || 0;
  const behind = Number.parseInt(behindStr, 10) || 0;
  const [remoteFullSha, remoteSubject, remoteDate, remotePluginRaw] = await Promise.all([
    runGit2(local.pluginRoot, ["rev-parse", targetRef]),
    runGitOptional(local.pluginRoot, ["log", "-1", "--format=%s", targetRef]),
    runGitOptional(local.pluginRoot, ["log", "-1", "--format=%cI", targetRef]),
    runGitOptional(local.pluginRoot, ["show", `${targetRef}:plugin.json`])
  ]);
  let remoteVersion = local.version;
  if (remotePluginRaw) {
    try {
      const parsed = JSON.parse(remotePluginRaw);
      if (parsed.version?.trim()) remoteVersion = normalizeVersion(parsed.version);
    } catch {
    }
  }
  const remoteShortSha = remoteFullSha.slice(0, 7);
  const localWithDefault = { ...local, defaultBranch };
  if (behind > 0) {
    const safety = evaluateGitSafety(localWithDefault, ahead);
    return {
      targetBranch: defaultBranch,
      remoteCommitFull: remoteFullSha,
      info: {
        status: "available",
        installMode: "git",
        source: "branch",
        currentVersion: local.version,
        currentCommit: local.commitShort,
        latestVersion: remoteVersion,
        latestCommit: remoteShortSha,
        behindCount: behind,
        releaseNotes: sanitizeReleaseNotes(remoteSubject ?? void 0),
        publishedAt: remoteDate ?? void 0,
        releaseUrl: local.commitShort && local.repoSlug ? `https://github.com/${local.repoSlug}/compare/${local.commitShort}...${remoteShortSha}` : void 0,
        checkedAt: nowIso,
        canAutoUpdate: safety.canAutoUpdate,
        ...safety.skipReason ? { skipReason: safety.skipReason } : {}
      }
    };
  }
  return {
    targetBranch: defaultBranch,
    remoteCommitFull: remoteFullSha,
    info: {
      status: "up-to-date",
      installMode: "git",
      source: "branch",
      currentVersion: local.version,
      currentCommit: local.commitShort,
      latestVersion: remoteVersion,
      latestCommit: remoteShortSha,
      behindCount: 0,
      checkedAt: nowIso,
      canAutoUpdate: false
    }
  };
}
async function inspectCopyRemoteBranch(local, apiBase, fetchImpl, nowIso) {
  let defaultBranch = "main";
  let commitRes = await fetchJson(
    `${apiBase}/repos/${local.repoSlug}/commits/${defaultBranch}`,
    local.version,
    fetchImpl
  );
  if (commitRes.status === 404) {
    const repoMeta = await fetchJson(
      `${apiBase}/repos/${local.repoSlug}`,
      local.version,
      fetchImpl
    );
    if (repoMeta.data?.default_branch) {
      defaultBranch = repoMeta.data.default_branch;
      commitRes = await fetchJson(
        `${apiBase}/repos/${local.repoSlug}/commits/${defaultBranch}`,
        local.version,
        fetchImpl
      );
    }
  }
  if (!commitRes.data?.sha) {
    throw new Error(commitRes.error || "\u65E0\u6CD5\u8BFB\u53D6\u8FDC\u7AEF\u5206\u652F\u63D0\u4EA4\u4FE1\u606F");
  }
  const remoteFullSha = commitRes.data.sha.trim();
  const remoteShortSha = remoteFullSha.slice(0, 7);
  const remoteSubject = commitRes.data.commit?.message?.split("\n")[0]?.trim();
  const remoteDate = commitRes.data.commit?.committer?.date || commitRes.data.commit?.author?.date;
  let remoteVersion = local.version;
  const manifestRes = await fetchJson(
    `${apiBase}/repos/${local.repoSlug}/contents/plugin.json?ref=${encodeURIComponent(defaultBranch)}`,
    local.version,
    fetchImpl
  );
  if (manifestRes.data?.content && manifestRes.data.encoding === "base64") {
    try {
      const decoded = Buffer.from(manifestRes.data.content.replace(/\s+/g, ""), "base64").toString("utf8");
      const parsed = JSON.parse(decoded);
      if (parsed.version?.trim()) remoteVersion = normalizeVersion(parsed.version);
    } catch {
    }
  }
  const versionNewer = compareSemver(remoteVersion, local.version) > 0;
  const commitChanged = Boolean(local.commitFull && local.commitFull !== remoteFullSha);
  const hasUpdate = versionNewer || commitChanged;
  const downloadUrl = `${apiBase}/repos/${local.repoSlug}/tarball/${encodeURIComponent(defaultBranch)}`;
  if (hasUpdate) {
    return {
      targetBranch: defaultBranch,
      remoteCommitFull: remoteFullSha,
      downloadUrl,
      info: {
        status: "available",
        installMode: "copy",
        source: "branch",
        currentVersion: local.version,
        currentCommit: local.commitShort,
        latestVersion: remoteVersion,
        latestCommit: remoteShortSha,
        releaseNotes: sanitizeReleaseNotes(remoteSubject),
        publishedAt: remoteDate,
        releaseUrl: commitRes.data.html_url,
        checkedAt: nowIso,
        canAutoUpdate: isAllowedDownloadUrl(downloadUrl, apiBase)
      }
    };
  }
  return {
    targetBranch: defaultBranch,
    remoteCommitFull: remoteFullSha,
    info: {
      status: "up-to-date",
      installMode: "copy",
      source: "branch",
      currentVersion: local.version,
      currentCommit: local.commitShort,
      latestVersion: remoteVersion,
      latestCommit: remoteShortSha,
      checkedAt: nowIso,
      canAutoUpdate: false
    }
  };
}
async function resolveUpdateTarget(local, options, nowIso) {
  const apiBase = getApiBase(options);
  const fetchImpl = options.fetchImpl ?? fetch;
  const releaseRes = await fetchJson(
    `${apiBase}/repos/${local.repoSlug}/releases/latest`,
    local.version,
    fetchImpl
  );
  if (releaseRes.status === 200 && releaseRes.data?.tag_name && !releaseRes.data.draft && !releaseRes.data.prerelease) {
    const latestVersion = normalizeVersion(releaseRes.data.tag_name);
    const cmp = compareSemver(latestVersion, local.version);
    if (cmp > 0) {
      if (local.installMode === "git") {
        await runGitOptional(local.pluginRoot, ["fetch", "--tags", "--quiet", "origin"], GIT_TIMEOUT_MS);
        const defaultBranch = await resolveDefaultBranch(local.pluginRoot);
        const countsRaw = await runGitOptional(local.pluginRoot, [
          "rev-list",
          "--left-right",
          "--count",
          `HEAD...origin/${defaultBranch}`
        ]);
        const ahead = Number.parseInt(countsRaw?.split(/\s+/)[0] ?? "0", 10) || 0;
        const safety = evaluateGitSafety({ ...local, defaultBranch }, ahead);
        return {
          targetTag: releaseRes.data.tag_name,
          targetBranch: defaultBranch,
          info: {
            status: "available",
            installMode: "git",
            source: "release",
            currentVersion: local.version,
            currentCommit: local.commitShort,
            latestVersion,
            releaseUrl: releaseRes.data.html_url,
            releaseNotes: sanitizeReleaseNotes(releaseRes.data.body || releaseRes.data.name),
            publishedAt: releaseRes.data.published_at,
            checkedAt: nowIso,
            canAutoUpdate: safety.canAutoUpdate,
            ...safety.skipReason ? { skipReason: safety.skipReason } : {}
          }
        };
      }
      const downloadUrl = pickReleaseDownloadUrl(releaseRes.data);
      const allowed = Boolean(downloadUrl && isAllowedDownloadUrl(downloadUrl, apiBase));
      return {
        targetTag: releaseRes.data.tag_name,
        downloadUrl: allowed ? downloadUrl : void 0,
        info: {
          status: "available",
          installMode: "copy",
          source: "release",
          currentVersion: local.version,
          currentCommit: local.commitShort,
          latestVersion,
          releaseUrl: releaseRes.data.html_url,
          releaseNotes: sanitizeReleaseNotes(releaseRes.data.body || releaseRes.data.name),
          publishedAt: releaseRes.data.published_at,
          checkedAt: nowIso,
          canAutoUpdate: allowed,
          ...allowed ? {} : { skipReason: "no_download_source" }
        }
      };
    }
    return {
      info: {
        status: "up-to-date",
        installMode: local.installMode,
        source: "release",
        currentVersion: local.version,
        currentCommit: local.commitShort,
        latestVersion,
        releaseUrl: releaseRes.data.html_url,
        publishedAt: releaseRes.data.published_at,
        checkedAt: nowIso,
        canAutoUpdate: false
      }
    };
  }
  if (releaseRes.status === 404 || local.installMode === "git") {
    try {
      if (local.installMode === "git") {
        return await inspectGitRemoteBranch(local, nowIso);
      }
      return await inspectCopyRemoteBranch(local, apiBase, fetchImpl, nowIso);
    } catch (branchErr) {
      const msg = branchErr instanceof Error ? branchErr.message : String(branchErr);
      throw new Error(releaseRes.error && releaseRes.status !== 404 ? `${releaseRes.error}; ${msg}` : msg);
    }
  }
  throw new Error(releaseRes.error || "\u65E0\u6CD5\u8FDE\u63A5 GitHub \u68C0\u67E5\u66F4\u65B0");
}
function hasAllBuildArtifacts(rootDir) {
  return REQUIRED_BUILD_ARTIFACTS.every((rel) => fs7.existsSync(path6.join(rootDir, rel)));
}
async function defaultBuildRunner(cwd, needsInstall) {
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  if (needsInstall || !fs7.existsSync(path6.join(cwd, "node_modules"))) {
    await execFileAsync(npmCmd, ["install", "--no-audit", "--no-fund"], {
      cwd,
      timeout: BUILD_TIMEOUT_MS,
      maxBuffer: 10 * 1024 * 1024
    });
  }
  await execFileAsync(npmCmd, ["run", "build"], {
    cwd,
    timeout: BUILD_TIMEOUT_MS,
    maxBuffer: 10 * 1024 * 1024
  });
}
async function downloadTarball(url, destPath, version, fetchImpl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      headers: buildApiHeaders(version),
      redirect: "follow",
      signal: controller.signal
    });
    if (!res.ok) {
      throw new Error(`\u4E0B\u8F7D\u66F4\u65B0\u5305\u5931\u8D25\uFF08HTTP ${res.status}\uFF09`);
    }
    const contentLength = Number(res.headers.get("content-length") || "0");
    if (contentLength > MAX_DOWNLOAD_BYTES) {
      throw new Error("\u66F4\u65B0\u5305\u4F53\u79EF\u8D85\u51FA\u5B89\u5168\u9650\u5236");
    }
    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0) {
      throw new Error("\u4E0B\u8F7D\u7684\u66F4\u65B0\u5305\u4E3A\u7A7A");
    }
    if (arrayBuffer.byteLength > MAX_DOWNLOAD_BYTES) {
      throw new Error("\u66F4\u65B0\u5305\u4F53\u79EF\u8D85\u51FA\u5B89\u5168\u9650\u5236");
    }
    fs7.writeFileSync(destPath, Buffer.from(arrayBuffer));
  } finally {
    clearTimeout(timer);
  }
}
function findExtractedRoot(extractDir) {
  const realExtract = fs7.realpathSync(extractDir);
  if (fs7.existsSync(path6.join(realExtract, "plugin.json"))) {
    return realExtract;
  }
  const entries = fs7.readdirSync(realExtract, { withFileTypes: true }).filter((e) => !e.name.startsWith("."));
  if (entries.length === 1 && entries[0]?.isDirectory()) {
    const candidate = fs7.realpathSync(path6.join(realExtract, entries[0].name));
    if (candidate.startsWith(`${realExtract}${path6.sep}`) && fs7.existsSync(path6.join(candidate, "plugin.json"))) {
      return candidate;
    }
  }
  throw new Error("\u66F4\u65B0\u5305\u7ED3\u6784\u65E0\u6548\uFF1A\u672A\u627E\u5230 plugin.json");
}
function validateTarEntries(listing) {
  for (const rawLine of listing.split(/\r?\n/)) {
    const entry = rawLine.trim();
    if (!entry) continue;
    const normalized = entry.replace(/\\/g, "/");
    if (normalized.startsWith("/") || normalized.split("/").includes("..")) {
      throw new Error(`\u66F4\u65B0\u5305\u5305\u542B\u4E0D\u5B89\u5168\u8DEF\u5F84\uFF1A${entry}`);
    }
  }
}
function copyRuntimeEntriesPreservingData(sourceRoot, targetRoot) {
  fs7.mkdirSync(targetRoot, { recursive: true });
  for (const entry of RUNTIME_ENTRIES) {
    const src = path6.join(sourceRoot, entry);
    const dst = path6.join(targetRoot, entry);
    if (!fs7.existsSync(src)) continue;
    fs7.rmSync(dst, { recursive: true, force: true });
    fs7.cpSync(src, dst, { recursive: true });
  }
  for (const binName of ["agy-git-server", "agy-git-hook"]) {
    const binPath = path6.join(targetRoot, "bin", binName);
    if (fs7.existsSync(binPath)) {
      fs7.chmodSync(binPath, 493);
    }
  }
}
function preserveRestartIfPending(next, cached) {
  if (cached?.restartRequired && next.status === "up-to-date") {
    return {
      ...next,
      status: "updated",
      restartRequired: true,
      updatedAt: cached.updatedAt
    };
  }
  return next;
}
async function getCachedUpdateInfo(store, options = {}) {
  const local = await inspectLocalInstall(options);
  const cached = store.getUpdateInfo();
  if (!cached) {
    return {
      status: "idle",
      installMode: local.installMode,
      currentVersion: local.version,
      currentCommit: local.commitShort
    };
  }
  return {
    ...cached,
    installMode: local.installMode,
    currentVersion: local.version,
    currentCommit: local.commitShort ?? cached.currentCommit
  };
}
async function checkForUpdates(store, opts = {}, options = {}) {
  const nowMs = (options.now ?? Date.now)();
  const nowIso = new Date(nowMs).toISOString();
  const cooldownMs = options.cooldownMs ?? UPDATE_CHECK_COOLDOWN_MS;
  const local = await inspectLocalInstall(options);
  const cached = store.getUpdateInfo();
  if (!opts.force && cached?.checkedAt && cached.status !== "error") {
    const lastChecked = Date.parse(cached.checkedAt);
    if (!Number.isNaN(lastChecked) && nowMs - lastChecked >= 0 && nowMs - lastChecked < cooldownMs) {
      const synced = {
        ...cached,
        installMode: local.installMode,
        currentVersion: local.version,
        currentCommit: local.commitShort ?? cached.currentCommit
      };
      if (opts.autoApply && synced.status === "available" && synced.canAutoUpdate && isAutoUpdateEnabled(store.getPrefs())) {
        return applyUpdate(store, options);
      }
      return synced;
    }
  }
  try {
    const resolved = await resolveUpdateTarget(local, options, nowIso);
    const info = preserveRestartIfPending(resolved.info, cached);
    store.saveUpdateInfo(info);
    if (opts.autoApply && info.status === "available" && info.canAutoUpdate && isAutoUpdateEnabled(store.getPrefs())) {
      return applyUpdate(store, options);
    }
    return info;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const errInfo = {
      status: "error",
      installMode: local.installMode,
      currentVersion: local.version,
      currentCommit: local.commitShort,
      checkedAt: nowIso,
      restartRequired: cached?.restartRequired,
      updatedAt: cached?.updatedAt,
      message
    };
    store.saveUpdateInfo(errInfo);
    return errInfo;
  }
}
async function performUpdate(store, options) {
  const nowMs = (options.now ?? Date.now)();
  const nowIso = new Date(nowMs).toISOString();
  const local = await inspectLocalInstall(options);
  const cached = store.getUpdateInfo();
  const apiBase = getApiBase(options);
  const fetchImpl = options.fetchImpl ?? fetch;
  const buildRunner = options.buildRunner ?? defaultBuildRunner;
  let resolved;
  try {
    resolved = await resolveUpdateTarget(local, options, nowIso);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const errInfo = {
      status: "error",
      installMode: local.installMode,
      currentVersion: local.version,
      currentCommit: local.commitShort,
      checkedAt: nowIso,
      restartRequired: cached?.restartRequired,
      updatedAt: cached?.updatedAt,
      message
    };
    store.saveUpdateInfo(errInfo);
    return errInfo;
  }
  if (resolved.info.status !== "available") {
    const synced = preserveRestartIfPending(resolved.info, cached);
    store.saveUpdateInfo(synced);
    return synced;
  }
  if (!resolved.info.canAutoUpdate) {
    store.saveUpdateInfo(resolved.info);
    return resolved.info;
  }
  try {
    if (local.installMode === "git") {
      const statusOut = await runGit2(local.pluginRoot, ["status", "--porcelain"]);
      if (statusOut.length > 0) {
        const skipped = {
          ...resolved.info,
          canAutoUpdate: false,
          skipReason: "dirty_worktree"
        };
        store.saveUpdateInfo(skipped);
        return skipped;
      }
      const lockPath = path6.join(local.pluginRoot, "package-lock.json");
      const prevLockHash = fileSha256(lockPath);
      const targetBranch = resolved.targetBranch || local.defaultBranch || "main";
      await runGit2(local.pluginRoot, ["pull", "--ff-only", "origin", targetBranch], DOWNLOAD_TIMEOUT_MS);
      if (resolved.targetTag && resolved.info.latestVersion) {
        const currentVerAfterPull = readLocalVersion(local.pluginRoot);
        if (compareSemver(currentVerAfterPull, resolved.info.latestVersion) < 0) {
          await runGitOptional(local.pluginRoot, ["merge", "--ff-only", `refs/tags/${resolved.targetTag}`]);
        }
      }
      const nextLockHash = fileSha256(lockPath);
      const needsInstall = prevLockHash !== nextLockHash || !fs7.existsSync(path6.join(local.pluginRoot, "node_modules"));
      await buildRunner(local.pluginRoot, needsInstall);
      if (!hasAllBuildArtifacts(local.pluginRoot)) {
        throw new Error("\u6784\u5EFA\u5B8C\u6210\u4F46\u7F3A\u5C11\u6838\u5FC3\u4EA7\u7269\uFF08dist/server.mjs \u7B49\uFF09");
      }
      const afterLocal = await inspectLocalInstall(options);
      const updated = {
        status: "updated",
        installMode: "git",
        source: resolved.info.source,
        currentVersion: afterLocal.version,
        currentCommit: afterLocal.commitShort,
        latestVersion: afterLocal.version,
        latestCommit: afterLocal.commitShort,
        releaseUrl: resolved.info.releaseUrl,
        releaseNotes: resolved.info.releaseNotes,
        publishedAt: resolved.info.publishedAt,
        checkedAt: nowIso,
        updatedAt: nowIso,
        restartRequired: true,
        canAutoUpdate: false
      };
      store.saveUpdateInfo(updated);
      return updated;
    }
    const downloadUrl = resolved.downloadUrl;
    if (!downloadUrl || !isAllowedDownloadUrl(downloadUrl, apiBase)) {
      const skipped = {
        ...resolved.info,
        canAutoUpdate: false,
        skipReason: "no_download_source"
      };
      store.saveUpdateInfo(skipped);
      return skipped;
    }
    const tempDir = fs7.mkdtempSync(path6.join(os4.tmpdir(), "agy-git-update-"));
    try {
      const archivePath = path6.join(tempDir, "update.tar.gz");
      const extractDir = path6.join(tempDir, "extract");
      fs7.mkdirSync(extractDir, { recursive: true });
      await downloadTarball(downloadUrl, archivePath, local.version, fetchImpl);
      const { stdout: listing } = await execFileAsync("tar", ["-tzf", archivePath], {
        timeout: GIT_TIMEOUT_MS,
        maxBuffer: 4 * 1024 * 1024
      });
      validateTarEntries(listing);
      await execFileAsync("tar", ["-xzf", archivePath, "-C", extractDir], {
        timeout: GIT_TIMEOUT_MS
      });
      const extractedRoot = findExtractedRoot(extractDir);
      if (!hasAllBuildArtifacts(extractedRoot)) {
        await buildRunner(extractedRoot, true);
        if (!hasAllBuildArtifacts(extractedRoot)) {
          throw new Error("\u6E90\u7801\u66F4\u65B0\u5305\u6784\u5EFA\u5B8C\u6210\u4F46\u7F3A\u5C11\u6838\u5FC3\u4EA7\u7269");
        }
      }
      copyRuntimeEntriesPreservingData(extractedRoot, local.pluginRoot);
      const newVersion = readLocalVersion(local.pluginRoot);
      const newCommitFull = resolved.remoteCommitFull;
      const meta = {
        version: newVersion,
        ...newCommitFull ? { commit: newCommitFull } : {},
        updatedAt: nowIso,
        installMode: "copy",
        source: resolved.info.source
      };
      fs7.writeFileSync(path6.join(local.pluginRoot, ".install-meta.json"), JSON.stringify(meta, null, 2));
      const newCommitShort = newCommitFull ? newCommitFull.slice(0, 7) : resolved.info.latestCommit;
      const updated = {
        status: "updated",
        installMode: "copy",
        source: resolved.info.source,
        currentVersion: newVersion,
        currentCommit: newCommitShort,
        latestVersion: newVersion,
        latestCommit: newCommitShort,
        releaseUrl: resolved.info.releaseUrl,
        releaseNotes: resolved.info.releaseNotes,
        publishedAt: resolved.info.publishedAt,
        checkedAt: nowIso,
        updatedAt: nowIso,
        restartRequired: true,
        canAutoUpdate: false
      };
      store.saveUpdateInfo(updated);
      return updated;
    } finally {
      fs7.rmSync(tempDir, { recursive: true, force: true });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const errInfo = {
      status: "error",
      installMode: local.installMode,
      source: resolved.info.source,
      currentVersion: local.version,
      currentCommit: local.commitShort,
      latestVersion: resolved.info.latestVersion,
      latestCommit: resolved.info.latestCommit,
      releaseUrl: resolved.info.releaseUrl,
      checkedAt: nowIso,
      restartRequired: cached?.restartRequired,
      updatedAt: cached?.updatedAt,
      message
    };
    store.saveUpdateInfo(errInfo);
    return errInfo;
  }
}
async function applyUpdate(store, options = {}) {
  const key = resolvePluginRoot(options.pluginRoot);
  const existing = inFlightApplies.get(key);
  if (existing) return existing;
  const task = performUpdate(store, options).finally(() => {
    inFlightApplies.delete(key);
  });
  inFlightApplies.set(key, task);
  return task;
}

// src/server/tools.ts
var APP_URI = "ui://agy-git/app.html";
var apiFields = {
  openaiBaseUrl: { type: "string" },
  openaiModel: { type: "string" },
  openaiApiKey: { type: "string", description: "\u7701\u7565\u4FDD\u7559\u540C\u4E00\u5730\u5740\u7684\u5DF2\u6709\u5BC6\u94A5\uFF0C\u7A7A\u5B57\u7B26\u4E32\u6E05\u9664\u3002" }
};
var TOOL_DEFINITIONS = [
  {
    name: "open_git_panel",
    title: "Git \u4F1A\u8BDD\u7BA1\u7406",
    description: "\u6253\u5F00 Antigravity Git \u4F1A\u8BDD\u7BA1\u7406\u4FA7\u8FB9\u680F\u6216\u5168\u5C40\u9762\u677F\uFF1A\u67E5\u770B\u6309\u4F1A\u8BDD\u5206\u7EC4\u7684\u6539\u52A8\u3001\u57FA\u4E8E AGENTS.md \u81EA\u52A8\u751F\u6210 commit message\u3001\u6267\u884C\u6309\u4F1A\u8BDD\u9694\u79BB\u63D0\u4EA4\u3001\u5207\u6362\u5206\u652F\u3001\u7BA1\u7406 Stash \u4E0E\u67E5\u770B\u63D0\u4EA4\u5386\u53F2\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: {
          type: "string",
          description: "\u53EF\u9009\uFF1AGit \u4ED3\u5E93\u8DEF\u5F84\uFF08\u7701\u7565\u65F6\u81EA\u52A8\u5B9A\u4F4D\u5F53\u524D\u6D3B\u8DC3\u5DE5\u4F5C\u533A\u4ED3\u5E93\uFF09"
        },
        tab: {
          type: "string",
          enum: ["overview", "changes"],
          description: "\u53EF\u9009\uFF1A\u6253\u5F00\u65F6\u9ED8\u8BA4\u5C55\u793A\u7684\u6807\u7B7E\u9875\uFF08Git \u603B\u89C8 / \u53D8\u66F4\u8BB0\u5F55\uFF09"
        }
      }
    },
    _meta: {
      ui: {
        resourceUri: APP_URI
      },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "aux_pane", title: "Git \u4F1A\u8BDD\u7BA1\u7406" },
          { type: "global", title: "Git \u4F1A\u8BDD\u7BA1\u7406" }
        ]
      }
    }
  },
  {
    name: "git_status",
    title: "\u67E5\u770B Git \u4E0E\u4F1A\u8BDD\u53D8\u66F4\u72B6\u6001",
    description: "\u83B7\u53D6\u5F53\u524D\u4ED3\u5E93\u5206\u652F\u3001\u540C\u6B65\u72B6\u6001\u4EE5\u53CA\u6309 Antigravity \u4F1A\u8BDD\uFF08conversationId\uFF09\u5206\u7EC4\u7684\u672A\u63D0\u4EA4\u6587\u4EF6\u5217\u8868\uFF08\u5305\u542B\u591A\u4F1A\u8BDD\u5171\u7528\u6587\u4EF6\u8B66\u544A\u4E0E\u672A\u5F52\u5C5E\u6587\u4EF6\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string", description: "\u53EF\u9009\uFF1A\u4ED3\u5E93\u8DEF\u5F84" },
        conversationId: { type: "string", description: "\u53EF\u9009\uFF1A\u5F53\u524D\u4F1A\u8BDD ID\uFF0C\u7528\u4E8E\u9AD8\u4EAE\u672C\u4F1A\u8BDD\u6539\u52A8" }
      }
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_commit_context",
    title: "\u83B7\u53D6\u63D0\u4EA4\u89C4\u5219\u4E0E\u53D8\u66F4\u4E0A\u4E0B\u6587",
    description: "\u8BFB\u53D6\u8BBE\u7F6E\u4E2D\u9009\u5B9A\u7684\u63D0\u4EA4\u89C4\u5219\uFF0C\u5E76\u805A\u5408\u6307\u5B9A\u4F1A\u8BDD\u6216\u6587\u4EF6\u7684\u7CBE\u7B80 git diff \u4E0E\u4F1A\u8BDD\u610F\u56FE\u3002",
    inputSchema: {
      type: "object",
      properties: {
        stagedOnly: { type: "boolean", description: "\u4EC5\u4F7F\u7528\u6682\u5B58\u533A\u5FEB\u7167" },
        repoPath: { type: "string", description: "\u53EF\u9009\uFF1A\u4ED3\u5E93\u8DEF\u5F84" },
        sessionId: { type: "string", description: "\u53EF\u9009\uFF1A\u76EE\u6807\u4F1A\u8BDD ID\uFF08\u5982\u5F53\u524D\u4F1A\u8BDD\u6216 unassigned\uFF09" },
        files: {
          type: "array",
          items: { type: "string" },
          description: "\u53EF\u9009\uFF1A\u6307\u5B9A\u8981\u751F\u6210 commit \u7684\u6587\u4EF6\u76F8\u5BF9\u8DEF\u5F84\u5217\u8868"
        }
      }
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "set_commit_draft",
    title: "\u5199\u5165 Commit \u8349\u7A3F\u5230\u4FA7\u8FB9\u680F\u9762\u677F",
    description: "\u5C06\u751F\u6210\u7684 commit message \u4FDD\u5B58\u5230\u9762\u677F\u8349\u7A3F\u533A\uFF0C\u5E76\u5237\u65B0\u4FA7\u8FB9\u680F UI \u8BA9\u7528\u6237\u76F4\u63A5\u9884\u89C8\u3001\u5FAE\u8C03\u5E76\u70B9\u51FB\u63D0\u4EA4\u3002",
    inputSchema: {
      type: "object",
      properties: {
        requestId: { type: "string", description: "\u9762\u677F\u63D0\u4F9B\u7684\u8349\u7A3F\u8BF7\u6C42\u7F16\u53F7\uFF0C\u539F\u6837\u4F20\u5165" },
        stagedOnly: { type: "boolean", description: "\u4EC5\u4F7F\u7528\u6682\u5B58\u533A\u5FEB\u7167" },
        repoPath: { type: "string", description: "\u53EF\u9009\uFF1A\u4ED3\u5E93\u8DEF\u5F84" },
        message: { type: "string", description: "\u751F\u6210\u7684 commit message \u5185\u5BB9" },
        sessionId: { type: "string", description: "\u53EF\u9009\uFF1A\u5173\u8054\u7684\u4F1A\u8BDD ID" },
        files: {
          type: "array",
          items: { type: "string" },
          description: "\u53EF\u9009\uFF1A\u5173\u8054\u7684\u6587\u4EF6\u5217\u8868"
        }
      },
      required: ["message"]
    },
    _meta: {
      ui: {
        visibility: ["model", "app"]
      }
    }
  },
  {
    name: "git_commit",
    title: "\u6267\u884C Git \u63D0\u4EA4\uFF08\u652F\u6301\u6309\u4F1A\u8BDD\u9694\u79BB\u63D0\u4EA4\uFF09",
    description: "\u6267\u884C git commit\u3002\u4F20\u5165 sessionId \u6216 files \u65F6\u4EC5\u7CBE\u51C6\u63D0\u4EA4\u76EE\u6807\u6587\u4EF6\uFF0C\u4E0D\u4F1A\u8BEF\u63D0\u4EA4\u6682\u5B58\u533A\u4E2D\u5176\u4ED6\u65E0\u5173\u6587\u4EF6\uFF1B\u53EF\u9644\u5E26 Antigravity-Session trailer \u4FBF\u4E8E\u6EAF\u6E90\u3002",
    inputSchema: {
      type: "object",
      properties: {
        expectedStaged: { type: "array", items: { type: "string" }, description: "\u63D0\u4EA4\u6682\u5B58\u533A\u524D\u6838\u5BF9\u6587\u4EF6\u5217\u8868" },
        repoPath: { type: "string", description: "\u53EF\u9009\uFF1A\u4ED3\u5E93\u8DEF\u5F84" },
        message: { type: "string", description: "\u63D0\u4EA4\u8BF4\u660E\uFF08commit message\uFF09" },
        sessionId: { type: "string", description: "\u53EF\u9009\uFF1A\u4EC5\u63D0\u4EA4\u8BE5\u4F1A\u8BDD\u8FFD\u8E2A\u5230\u7684\u672A\u63D0\u4EA4\u6587\u4EF6" },
        files: {
          type: "array",
          items: { type: "string" },
          description: "\u53EF\u9009\uFF1A\u660E\u786E\u6307\u5B9A\u8981\u63D0\u4EA4\u7684\u6587\u4EF6\u8DEF\u5F84\u5217\u8868\uFF08\u4F18\u5148\u7EA7\u9AD8\u4E8E sessionId\uFF09"
        },
        stageAll: { type: "boolean", description: "\u53EF\u9009\uFF1A\u672A\u4F20 files/sessionId \u65F6\u662F\u5426\u5148\u6682\u5B58\u5168\u90E8\u6539\u52A8" },
        includeSessionTrailer: {
          type: "boolean",
          description: "\u53EF\u9009\uFF1A\u662F\u5426\u9644\u5E26 Antigravity-Session trailer\u3002\u81EA\u5B9A\u4E49\u89C4\u5219\u7981\u6B62\u65F6\u4E0D\u9644\u5E26\u3002"
        },
        amend: { type: "boolean", description: "\u53EF\u9009\uFF1A\u662F\u5426\u8FFD\u52A0\u4FEE\u6539\u4E0A\u4E00\u6B21\u63D0\u4EA4\uFF08git commit --amend\uFF09" }
      },
      required: ["message"]
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_stage",
    title: "\u6682\u5B58\u6587\u4EF6 (git add)",
    description: "\u6682\u5B58\u6307\u5B9A\u6587\u4EF6\u3001\u67D0\u4E2A\u4F1A\u8BDD\u7684\u5168\u90E8\u6587\u4EF6\uFF0C\u6216\u6682\u5B58\u6574\u4E2A\u5DE5\u4F5C\u533A\u6539\u52A8\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        files: { type: "array", items: { type: "string" } },
        sessionId: { type: "string" },
        all: { type: "boolean" }
      }
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_unstage",
    title: "\u53D6\u6D88\u6682\u5B58 (git reset)",
    description: "\u5C06\u6307\u5B9A\u6587\u4EF6\u3001\u67D0\u4E2A\u4F1A\u8BDD\u7684\u6587\u4EF6\u6216\u5168\u90E8\u6682\u5B58\u533A\u6587\u4EF6\u79FB\u51FA\u6682\u5B58\u533A\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        files: { type: "array", items: { type: "string" } },
        sessionId: { type: "string" },
        all: { type: "boolean" }
      }
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_branch",
    title: "\u5206\u652F\u7BA1\u7406",
    description: "\u5217\u51FA\u672C\u5730\u4E0E\u8FDC\u7A0B\u5206\u652F\u3001\u5207\u6362\u5230\u6307\u5B9A\u5206\u652F\u3001\u57FA\u4E8E\u5F53\u524D HEAD \u521B\u5EFA\u65B0\u5206\u652F\uFF0C\u6216\u5220\u9664\u672C\u5730\u975E\u5F53\u524D\u5206\u652F\uFF08\u5220\u9664\u987B\u663E\u5F0F\u4F20 confirm: true\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        action: { type: "string", enum: ["list", "checkout", "create", "delete"] },
        name: { type: "string", description: "checkout\u3001create \u6216 delete \u65F6\u7684\u5206\u652F\u540D" },
        force: {
          type: "boolean",
          description: "delete \u65F6\u662F\u5426\u5F3A\u5236\u5220\u9664\u672A\u5408\u5E76\u5206\u652F\uFF08git branch -D\uFF09\uFF1B\u9ED8\u8BA4 false\uFF08\u5B89\u5168\u5220\u9664 -d\uFF09"
        },
        confirm: {
          type: "boolean",
          description: "delete \u65F6\u7684\u660E\u786E\u786E\u8BA4\u6807\u8BB0\uFF0C\u5FC5\u987B\u663E\u5F0F\u4F20\u5165 true \u624D\u4F1A\u6267\u884C\u5220\u9664\u3002"
        }
      },
      required: ["action"]
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_sync",
    title: "\u8FDC\u7A0B\u540C\u6B65 (fetch / pull / push)",
    description: "\u6267\u884C git fetch\u3001git pull \u6216 git push \u540C\u6B65\u8FDC\u7A0B\u4ED3\u5E93\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        action: { type: "string", enum: ["fetch", "pull", "push"] },
        setUpstream: { type: "boolean", description: "push \u65F6\u662F\u5426\u9644\u5E26 -u origin <branch>" }
      },
      required: ["action"]
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_stash",
    title: "\u7BA1\u7406 Git Stash",
    description: "\u5217\u51FA\u3001\u521B\u5EFA\uFF08push\uFF09\u3001\u5F39\u51FA\uFF08pop\uFF09\u6216\u5220\u9664\uFF08drop\uFF09Git \u6682\u5B58\u6808\u6761\u76EE\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        action: { type: "string", enum: ["list", "push", "pop", "drop"] },
        message: { type: "string", description: "push \u65F6\u7684\u5907\u6CE8\u8BF4\u660E" },
        ref: { type: "string", description: "pop/drop \u65F6\u7684 stash \u5F15\u7528\uFF0C\u5982 stash@{0}" },
        includeUntracked: { type: "boolean", description: "push \u65F6\u662F\u5426\u5305\u542B\u672A\u8DDF\u8E2A\u6587\u4EF6\uFF08\u9ED8\u8BA4 true\uFF09" }
      },
      required: ["action"]
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_log",
    title: "\u67E5\u770B\u63D0\u4EA4\u5386\u53F2",
    description: "\u67E5\u770B\u6700\u8FD1\u63D0\u4EA4\u8BB0\u5F55\uFF0C\u5E76\u81EA\u52A8\u89E3\u6790\u5176\u4E2D\u7684 Antigravity-Session \u6EAF\u6E90\u6807\u8BB0\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        limit: { type: "number", description: "\u8FD4\u56DE\u6761\u6570\uFF081-100\uFF0C\u9ED8\u8BA4 25\uFF09" }
      }
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  // ---- App-only UI helper tools ----
  {
    name: "app_refresh_state",
    title: "\u5237\u65B0\u9762\u677F\u72B6\u6001",
    description: "\u4F9B MCP App UI \u5237\u65B0\u4ED3\u5E93\u72B6\u6001\u3001\u4F1A\u8BDD\u5206\u7EC4\u3001\u5206\u652F\u3001Stash \u4E0E\u5386\u53F2\u6570\u636E\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        requestId: { type: "string" },
        persistRepo: { type: "boolean" },
        contextOnly: { type: "boolean" }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_generate_ai_draft",
    title: "\u540E\u53F0\u751F\u6210 Commit \u8349\u7A3F",
    description: "\u4F9B MCP App UI \u5728\u540E\u53F0\u6309\u63D0\u4EA4\u89C4\u5219\u548C\u9009\u5B9A\u8303\u56F4\u7684 Diff \u751F\u6210 commit \u8349\u7A3F\uFF0C\u4E0D\u5411\u5F53\u524D\u4F1A\u8BDD\u53D1\u9001\u6D88\u606F\u3002",
    inputSchema: {
      type: "object",
      properties: {
        generationMode: { type: "string", enum: GENERATION_MODES },
        openaiBaseUrl: { type: "string" },
        requestId: { type: "string", description: "\u9762\u677F\u63D0\u4F9B\u7684\u8349\u7A3F\u8BF7\u6C42\u7F16\u53F7\uFF0C\u539F\u6837\u4F20\u5165" },
        stagedOnly: { type: "boolean", description: "\u4EC5\u4F7F\u7528\u6682\u5B58\u533A\u5FEB\u7167" },
        repoPath: { type: "string" },
        sessionId: { type: "string" },
        files: { type: "array", items: { type: "string" } }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_file_diff",
    title: "\u83B7\u53D6\u5355\u6587\u4EF6 Diff",
    description: "\u4F9B MCP App UI \u6309\u9700\u83B7\u53D6\u5355\u4E2A\u6587\u4EF6\u7684 unified diff\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        filePath: { type: "string" },
        staged: { type: "boolean" }
      },
      required: ["filePath"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_commit_detail",
    title: "\u83B7\u53D6\u63D0\u4EA4\u8BE6\u60C5 Diff",
    description: "\u4F9B MCP App UI \u6309\u9700\u83B7\u53D6\u67D0\u6B21\u63D0\u4EA4\u7684\u6539\u52A8\u6458\u8981\u4E0E patch\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" }
      },
      required: ["hash"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_commit_summary",
    title: "\u83B7\u53D6\u63D0\u4EA4\u6587\u4EF6\u5217\u8868\u4E0E\u7EDF\u8BA1",
    description: "\u4F9B MCP App UI \u5C55\u793A\u67D0\u6B21\u63D0\u4EA4\u7684\u6587\u4EF6\u5217\u8868\u4E0E +N \u2212M \u589E\u5220\u884C\u7EDF\u8BA1\uFF08\u4E00\u6B21\u8C03\u7528\u8FD4\u56DE\u5168\u90E8\u6587\u4EF6\uFF0C\u4E0D\u6309\u6587\u4EF6\u6279\u91CF\u62C9\u53D6\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" }
      },
      required: ["hash"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_revert_commit",
    title: "\u8FD8\u539F\u6B64\u63D0\u4EA4",
    description: "\u4F9B MCP App UI \u5728\u7528\u6237\u786E\u8BA4\u540E\u8FD8\u539F\u6307\u5B9A\u63D0\u4EA4\uFF08\u65B0\u589E\u4E00\u4E2A revert \u63D0\u4EA4\uFF0C\u4E0D\u91CD\u5199\u5386\u53F2\uFF09\u3002\u51B2\u7A81\u6216\u76EE\u6807\u6587\u4EF6\u88AB\u672A\u63D0\u4EA4\u6539\u52A8\u5360\u7528\u65F6\u81EA\u52A8\u53D6\u6D88\u5E76\u4FDD\u6301\u5DE5\u4F5C\u533A\u4E0D\u53D8\u3002\u5408\u5E76\u63D0\u4EA4\u9700\u8981\u4E3B\u7EBF\uFF0C\u9762\u677F\u4E0D\u652F\u6301\uFF0C\u4F1A\u76F4\u63A5\u62D2\u7EDD\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" },
        confirm: {
          type: "boolean",
          description: "\u5FC5\u987B\u663E\u5F0F\u4E3A true\uFF1B\u7F3A\u7701\u65F6\u62D2\u7EDD\u6267\u884C\uFF08\u4F9B UI \u7684\u4E8C\u6B21\u786E\u8BA4\u4F7F\u7528\uFF09"
        }
      },
      required: ["hash", "confirm"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_reset_commit",
    title: "\u91CD\u7F6E\u5230\u6B64\u63D0\u4EA4",
    description: "\u4F9B MCP App UI \u5728\u7528\u6237\u786E\u8BA4\u540E\u628A\u5F53\u524D\u5206\u652F\u79FB\u5230\u6307\u5B9A\u63D0\u4EA4\u3002mode=soft \u4FDD\u7559\u6539\u52A8\u5728\u6682\u5B58\u533A\uFF0Cmixed \u4FDD\u7559\u5728\u5DE5\u4F5C\u533A\uFF0Chard \u4E22\u5F03\u5DF2\u8DDF\u8E2A\u6587\u4EF6\u7684\u672A\u63D0\u4EA4\u6539\u52A8\uFF0C\u9047\u5230\u672A\u8DDF\u8E2A\u8DEF\u5F84\u51B2\u7A81\u4F1A\u62D2\u7EDD\u6267\u884C\u3002",
    inputSchema: {
      type: "object",
      properties: {
        expectedLoss: { type: "array", items: { type: "string" } },
        repoPath: { type: "string" },
        hash: { type: "string" },
        mode: { type: "string", enum: ["soft", "mixed", "hard"], description: "\u9ED8\u8BA4 mixed" },
        confirm: {
          type: "boolean",
          description: "\u5FC5\u987B\u663E\u5F0F\u4E3A true\uFF1Bhard \u6A21\u5F0F\u8FD8\u8981\u6C42 confirmHard=true"
        },
        confirmHard: {
          type: "boolean",
          description: "mode=hard \u65F6\u5FC5\u987B\u4E3A true\uFF0C\u8868\u793A\u7528\u6237\u5DF2\u770B\u5230\u5C06\u88AB\u4E22\u5F03\u7684\u6587\u4EF6\u5217\u8868"
        }
      },
      required: ["hash", "confirm"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_preview_reset",
    title: "\u9884\u89C8\u91CD\u7F6E\u5C06\u4E22\u5F03\u7684\u6539\u52A8",
    description: "\u4F9B MCP App UI \u5728\u91CD\u7F6E\u786E\u8BA4\u6846\u91CC\u5217\u51FA hard \u91CD\u7F6E\u4F1A\u4E22\u5F03\u7684\u5DF2\u8DDF\u8E2A\u6587\u4EF6\uFF0C\u53CA\u672A\u8DDF\u8E2A\u8DEF\u5F84\u51B2\u7A81\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" }
      },
      required: ["hash"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_create_tag",
    title: "\u521B\u5EFA\u6807\u7B7E",
    description: "\u4F9B MCP App UI \u5728\u7528\u6237\u786E\u8BA4\u540E\u4E8E\u6307\u5B9A\u63D0\u4EA4\u521B\u5EFA\u6807\u7B7E\u3002\u586B\u4E86 message \u521B\u5EFA\u9644\u6CE8\u6807\u7B7E\uFF08annotated\uFF09\uFF0C\u5426\u5219\u521B\u5EFA\u8F7B\u91CF\u6807\u7B7E\u3002\u5DF2\u5B58\u5728\u7684\u6807\u7B7E\u4E0D\u4F1A\u88AB\u79FB\u52A8\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" },
        name: { type: "string" },
        message: { type: "string", description: "\u53EF\u9009\uFF1A\u586B\u5199\u540E\u521B\u5EFA\u9644\u6CE8\u6807\u7B7E" },
        confirm: {
          type: "boolean",
          description: "\u5FC5\u987B\u663E\u5F0F\u4E3A true\uFF1B\u7F3A\u7701\u65F6\u62D2\u7EDD\u6267\u884C"
        }
      },
      required: ["hash", "name", "confirm"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_commit_log",
    title: "\u6309\u5F15\u7528\u8BFB\u53D6\u63D0\u4EA4\u5386\u53F2",
    description: "\u4F9B MCP App UI \u5728\u603B\u89C8\u91CC\u6309\u5206\u652F / \u6807\u7B7E / HEAD \u8BFB\u53D6\u63D0\u4EA4\u5386\u53F2\uFF08\u542B\u7236\u63D0\u4EA4\u4E0E\u88C5\u9970\u4FE1\u606F\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        skip: { type: "integer", minimum: 0 },
        repoPath: { type: "string" },
        ref: { type: "string", description: "\u5206\u652F\u3001\u6807\u7B7E\u6216 HEAD\uFF1B\u7701\u7565\u65F6\u4E3A HEAD" },
        limit: { type: "number", description: "\u8FD4\u56DE\u6761\u6570\uFF081-400\uFF0C\u9ED8\u8BA4 60\uFF09" }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_commit_file_diff",
    title: "\u83B7\u53D6\u63D0\u4EA4\u4E2D\u5355\u6587\u4EF6 Diff",
    description: "\u4F9B MCP App UI \u67E5\u770B\u67D0\u6B21\u63D0\u4EA4\u91CC\u5355\u4E2A\u6587\u4EF6\u7684 patch\uFF08\u5408\u5E76\u63D0\u4EA4\u6309\u7B2C\u4E00\u7236\u63D0\u4EA4\u8BA1\u7B97\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" },
        filePath: { type: "string" },
        origPath: { type: "string", description: "\u91CD\u547D\u540D/\u590D\u5236\u524D\u7684\u8DEF\u5F84\uFF0C\u7528\u4E8E\u8BA9 patch \u8DEF\u5F84\u8FC7\u6EE4\u540C\u65F6\u547D\u4E2D\u4E24\u4FA7" }
      },
      required: ["hash", "filePath"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_generate_fast_draft",
    title: "\u5373\u65F6\u89C4\u5219\u751F\u6210 Commit \u8349\u7A3F",
    description: "\u4F9B MCP App UI \u6839\u636E AGENTS.md \u89C4\u5219\u3001\u9009\u4E2D\u6587\u4EF6\u548C\u4F1A\u8BDD\u6807\u9898\u5373\u65F6\u751F\u6210 commit \u8349\u7A3F\u3002",
    inputSchema: {
      type: "object",
      properties: {
        stagedOnly: { type: "boolean", description: "\u4EC5\u4F7F\u7528\u6682\u5B58\u533A\u5FEB\u7167" },
        repoPath: { type: "string" },
        sessionId: { type: "string" },
        files: { type: "array", items: { type: "string" } }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_save_draft",
    title: "\u6301\u4E45\u5316\u8349\u7A3F",
    description: "\u4F9B MCP App UI \u4FDD\u5B58\u6B63\u5728\u7F16\u8F91\u7684 commit message \u8349\u7A3F\u3002",
    inputSchema: {
      type: "object",
      properties: {
        stagedOnly: { type: "boolean", description: "\u4EC5\u4F7F\u7528\u6682\u5B58\u533A\u5FEB\u7167" },
        repoPath: { type: "string" },
        message: { type: "string" },
        sessionId: { type: "string" },
        files: { type: "array", items: { type: "string" } }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_discard_files",
    title: "\u653E\u5F03\u5DE5\u4F5C\u533A\u6539\u52A8",
    description: '\u4F9B MCP App UI \u5728\u7528\u6237\u786E\u8BA4\u540E\u653E\u5F03\u6307\u5B9A\u6587\u4EF6\u7684\u672A\u63D0\u4EA4\u4FEE\u6539\u3002\u9ED8\u8BA4\u53EA\u4E22\u5F03\u5DE5\u4F5C\u533A\u4E00\u4FA7\uFF08\u9ED8\u8BA4 side=worktree\uFF09\uFF0C\u6682\u5B58\u533A\u7684\u5FEB\u7167\u4FDD\u7559\uFF1B\u4F20 side="all" \u624D\u8FDE\u6682\u5B58\u533A\u4E00\u8D77\u4E22\u5F03\u3002',
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        files: { type: "array", items: { type: "string" } },
        side: {
          type: "string",
          enum: ["worktree", "all"],
          description: "\u53EF\u9009\uFF1Aworktree \u53EA\u4E22\u5F03\u5DE5\u4F5C\u533A\u6539\u52A8\uFF08\u9ED8\u8BA4\uFF09\uFF0Call \u8FDE\u540C\u6682\u5B58\u533A\u4E00\u8D77\u4E22\u5F03"
        }
      },
      required: ["files"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_reassign_files",
    title: "\u8C03\u6574\u6587\u4EF6\u4F1A\u8BDD\u5F52\u5C5E",
    description: "\u4F9B MCP App UI \u5C06\u6307\u5B9A\u6587\u4EF6\u5F52\u5C5E\u5230\u76EE\u6807\u4F1A\u8BDD\u6216\u8BBE\u4E3A\u672A\u5F52\u5C5E\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        files: { type: "array", items: { type: "string" } },
        targetSessionId: { type: ["string", "null"] }
      },
      required: ["files"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_test_openai",
    title: "\u6D4B\u8BD5 API \u8FDE\u63A5",
    description: "\u7528\u7B80\u77ED\u7684\u6D4B\u8BD5\u6D88\u606F\u68C0\u67E5\u6A21\u578B\u662F\u5426\u53EF\u7528\uFF0C\u4E0D\u8BFB\u53D6\u4ED3\u5E93\uFF0C\u4E5F\u4E0D\u4FDD\u5B58\u8BBE\u7F6E\u3002",
    inputSchema: { type: "object", properties: apiFields, required: ["openaiBaseUrl", "openaiModel"] },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_update_prefs",
    title: "\u66F4\u65B0\u7528\u6237\u504F\u597D",
    description: "\u4F9B MCP App UI \u6301\u4E45\u5316\u63D0\u4EA4\u4FE1\u606F\u751F\u6210\u65B9\u5F0F\u3001\u6EAF\u6E90\u6807\u8BB0\u3001\u6700\u8FD1\u4ED3\u5E93\u548C\u81EA\u5B9A\u4E49\u63D0\u4EA4\u89C4\u5219\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        includeSessionTrailer: { type: "boolean" },
        autoUpdate: { type: "boolean", description: "\u68C0\u6D4B\u5230\u65B0\u7248\u672C\u65F6\u81EA\u52A8\u62C9\u53D6\u5E76\u6784\u5EFA\u66F4\u65B0\uFF08\u4EC5\u5DE5\u4F5C\u533A\u5E72\u51C0\u65F6\u751F\u6548\uFF09" },
        lastSelectedRepo: { type: ["string", "null"] },
        customCommitRules: { type: "string", description: "\u5168\u5C40\u63D0\u4EA4\u89C4\u5219\u5185\u5BB9\u3002" },
        commitRuleSource: { type: "string", enum: COMMIT_RULE_SOURCES },
        generationMode: { type: "string", enum: GENERATION_MODES },
        locale: { type: "string", enum: UI_LOCALES },
        cliModel: { type: "string" },
        ...apiFields
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_check_update",
    title: "\u68C0\u67E5\u63D2\u4EF6\u66F4\u65B0",
    description: "\u4F9B MCP App UI \u68C0\u67E5 agy-git \u65B0\u7248\u672C\uFF08\u4F18\u5148 GitHub Releases\uFF0C\u65E0 Release \u65F6\u56DE\u9000\u5BF9\u6BD4\u8FDC\u7AEF\u4E3B\u5206\u652F\uFF09\u3002\u652F\u6301\u51B7\u5374\u7F13\u5B58\u4E0E\u53EF\u9009\u81EA\u52A8\u66F4\u65B0\u3002",
    inputSchema: {
      type: "object",
      properties: {
        force: { type: "boolean", description: "\u662F\u5426\u5FFD\u7565 6 \u5C0F\u65F6\u51B7\u5374\u7F13\u5B58\u5F3A\u5236\u68C0\u67E5" },
        autoApply: { type: "boolean", description: "\u82E5\u7528\u6237\u5F00\u542F\u81EA\u52A8\u66F4\u65B0\u4E14\u5F53\u524D\u5B89\u88C5\u72B6\u6001\u5B89\u5168\uFF0C\u662F\u5426\u5728\u68C0\u6D4B\u5230\u66F4\u65B0\u540E\u81EA\u52A8\u6267\u884C\u66F4\u65B0" }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_apply_update",
    title: "\u6267\u884C\u63D2\u4EF6\u66F4\u65B0",
    description: "\u4F9B MCP App UI \u62C9\u53D6\u5E76\u6784\u5EFA/\u5B89\u88C5 agy-git \u6700\u65B0\u7248\u672C\u3002Git \u8F6F\u94FE\u63A5\u5B89\u88C5\u4F1A\u6821\u9A8C\u5DE5\u4F5C\u533A\u5E72\u51C0\u540E\u5FEB\u8FDB\u62C9\u53D6\u5E76\u6784\u5EFA\uFF1B\u72EC\u7ACB\u590D\u5236\u5B89\u88C5\u4F1A\u4E0B\u8F7D\u66F4\u65B0\u5305\u5E76\u4FDD\u7559 .data \u76EE\u5F55\u3002",
    inputSchema: {
      type: "object",
      properties: {}
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_restart_server",
    title: "\u91CD\u542F\u63D2\u4EF6 MCP \u670D\u52A1",
    description: "\u4F9B MCP App UI \u5728\u66F4\u65B0\u5B8C\u6210\u540E\u5B89\u5168\u9000\u51FA\u65E7 MCP Server \u8FDB\u7A0B\uFF0C\u4EE5\u4FBF\u5BBF\u4E3B\u91CD\u65B0\u62C9\u8D77\u6700\u65B0\u6784\u5EFA\u4EA7\u7269\u3002",
    inputSchema: {
      type: "object",
      properties: {}
    },
    _meta: { ui: { visibility: ["app"] } }
  }
];
var LIVE_REPO_TTL_MS = 30 * 6e4;
async function firstRepo(paths) {
  for (const candidate of paths) {
    if (!candidate || !fs8.existsSync(candidate)) continue;
    const root = await findRepoRoot(candidate);
    if (root) return root;
  }
  return null;
}
async function resolveTargetRepo(store, requestedRepoPath, ctx = {}) {
  if (requestedRepoPath !== void 0) return firstRepo([requestedRepoPath]);
  const paths = [...ctx.metaWorkspacePaths ?? [], ...ctx.roots ?? []];
  if (paths.length) return firstRepo(paths);
  const runtime = store.getRuntime();
  const observedId = runtime.activeRepoConvId || (!runtime.activeRepoSeenAt ? runtime.activeConversationId : void 0);
  const liveId = ctx.conversationId?.trim();
  const projectId = ctx.projectId?.trim();
  const conversationId = liveId || (!projectId ? getActiveConversationId(store) : null);
  const sameObservation = conversationId && conversationId === observedId;
  if (sameObservation && runtime.activeWorkspacePath && !runtime.activeRepoRoot) {
    return firstRepo([runtime.activeWorkspacePath]);
  }
  const mapped = conversationId ? runtime.conversationRepoMap?.[conversationId] : void 0;
  const workspace = conversationId ? await conversationWorkspace(conversationId) : void 0;
  if (workspace?.folders.length) {
    const folders = workspace.folders;
    if (mapped && folders.includes(mapped)) return firstRepo([mapped, ...folders]);
    return firstRepo(folders);
  }
  if (workspace && !workspace.projectId && !projectId) return null;
  const root = await firstRepo([mapped, sameObservation ? runtime.activeRepoRoot : void 0]);
  if (root) return root;
  const project = projectId || workspace?.projectId || (conversationId && !ctx.skipRemoteLookup ? (await fetchConversationInfo(conversationId)).projectId : void 0);
  if (project) {
    const folders = projectFolders(project);
    if (folders) return firstRepo(folders);
    if (!liveId && !runtime.activeRepoRoot && runtime.activeWorkspacePath) return null;
    return firstRepo([runtime.projectRepoMap?.[project]]);
  }
  if (liveId) return null;
  return firstRepo([runtime.activeRepoRoot]);
}
function getActiveConversationId(store, explicitConvId, ctx) {
  if (explicitConvId?.trim()) return explicitConvId.trim();
  if (ctx?.conversationId?.trim()) return ctx.conversationId.trim();
  if (ctx?.projectId) return null;
  const runtime = store.getRuntime();
  return runtime.activeRepoConvId || runtime.activeConversationId || null;
}
async function resolveFilesForSession(store, repoRoot, sessionId, ctx) {
  const status = await getRepoStatus(repoRoot);
  const groups = await store.buildSessionGroups(
    repoRoot,
    status.files,
    getActiveConversationId(store, void 0, ctx),
    (convId) => fetchConversationTitle(convId)
  );
  const matched = groups.find((g) => g.conversationId === sessionId);
  return {
    files: matched ? matched.files.map((f) => f.path) : [],
    group: matched
  };
}
var HISTORY_RULE_LOG_LIMIT = 20;
async function resolveRulesForRepo(repoRoot, targetFiles, prefs, existingLogs) {
  if (getCommitRuleSource(prefs) === "history") {
    const logs = existingLogs ?? (repoRoot ? await getLog(repoRoot, HISTORY_RULE_LOG_LIMIT).catch(() => []) : []);
    return resolveCommitRules(repoRoot, targetFiles, prefs, logs);
  }
  return resolveCommitRules(repoRoot, targetFiles, prefs);
}
async function buildPanelData(store, opts = {}) {
  const runtime = store.getRuntime();
  const prefs = store.getPrefs();
  const activeConversationId = getActiveConversationId(store, opts.conversationId, opts.ctx);
  const ctx = opts.conversationId?.trim() ? { ...opts.ctx, conversationId: opts.conversationId.trim() } : opts.ctx;
  const repoRoot = await resolveTargetRepo(store, opts.repoPath, ctx);
  if (!repoRoot) {
    const mergedRepos = Array.from(
      new Set(runtime.recentRepos.filter((p) => fs8.existsSync(p)))
    );
    const ruleSource = getCommitRuleSource(prefs);
    const update2 = await getCachedUpdateInfo(store, ctx?.updaterOptions).catch(() => void 0);
    return {
      repo: null,
      activeConversationId,
      recentRepos: mergedRepos,
      sessions: [],
      commitRules: ruleSource === "project" || ruleSource === "history" ? null : resolveCommitRules(null, [], prefs),
      draft: null,
      branches: [],
      stashes: [],
      logs: [],
      tags: [],
      ...update2 ? { update: update2 } : {},
      prefs,
      initialTab: opts.tab,
      error: "\u672A\u68C0\u6D4B\u5230\u5F53\u524D\u4F1A\u8BDD\u6B63\u5728\u4F7F\u7528\u7684 Git \u5DE5\u4F5C\u533A\u3002\u8BF7\u5728\u7F16\u8F91\u5668\u4E2D\u6253\u5F00\u4E00\u4E2A Git \u9879\u76EE\u540E\u518D\u6253\u5F00\u672C\u9762\u677F\uFF1B\u9762\u677F\u4F1A\u81EA\u52A8\u8DDF\u968F\u6240\u5728\u5DE5\u4F5C\u533A\uFF0C\u65E0\u9700\u624B\u52A8\u9009\u62E9\u4ED3\u5E93\u3002"
    };
  }
  if (opts.persistSelection && opts.repoPath) {
    store.updatePrefs({ lastSelectedRepo: repoRoot });
  }
  const [repo, branches, stashes, logs, tags] = await Promise.all([
    getRepoStatus(repoRoot),
    listBranches(repoRoot),
    listStashes(repoRoot),
    getLog(repoRoot, 25),
    listTags(repoRoot)
  ]);
  const sessions = await store.buildSessionGroups(
    repoRoot,
    repo.files,
    activeConversationId,
    (convId) => fetchConversationTitle(convId)
  );
  const [stats, update] = await Promise.all([
    getChangeStats(repoRoot, repo.files).catch(() => void 0),
    getCachedUpdateInfo(store, ctx?.updaterOptions).catch(() => void 0)
  ]);
  const currentPrefs = store.getPrefs();
  const commitRules = resolveCommitRules(
    repoRoot,
    repo.files.map((f) => f.path),
    currentPrefs,
    logs
  );
  const draft = store.getDraft(repoRoot);
  const updatedRuntime = store.getRuntime();
  const recentRepos = Array.from(
    new Set([repoRoot, ...updatedRuntime.recentRepos].filter((p) => fs8.existsSync(p)))
  );
  return {
    repo,
    activeConversationId,
    recentRepos,
    sessions,
    commitRules,
    projectRules: commitRules.source === "project" ? commitRules : resolveCommitRules(repoRoot, repo.files.map((f) => f.path), { ...currentPrefs, commitRuleSource: "project" }),
    historyRules: commitRules.source === "history" ? commitRules : describeHistoryCommitRules(logs),
    draft,
    branches,
    stashes,
    logs,
    tags,
    ...stats ? { stats } : {},
    ...update ? { update } : {},
    prefs: currentPrefs,
    initialTab: opts.tab
  };
}
function summarizePanelText(data) {
  if (!data.repo) {
    return data.error || "\u5F53\u524D\u672A\u627E\u5230 Git \u4ED3\u5E93\u3002";
  }
  const sessionLines = data.sessions.map(
    (s) => `- ${s.isCurrent ? "[\u5F53\u524D\u4F1A\u8BDD] " : ""}${s.title} (${s.conversationId}): ${s.files.length} \u4E2A\u6587\u4EF6`
  );
  const ruleSummary = data.commitRules?.source === "global" ? "\u5DF2\u542F\u7528\u5168\u5C40\u63D0\u4EA4\u89C4\u5219" : data.commitRules?.source === "history" ? data.commitRules.previewExcerpt ? "\u5DF2\u542F\u7528\u5386\u53F2\u63D0\u4EA4\u53C2\u8003\u89C4\u5219" : "\u5DF2\u542F\u7528\u5386\u53F2\u63D0\u4EA4\u53C2\u8003\u89C4\u5219\uFF08\u6682\u65E0\u5386\u53F2\u63D0\u4EA4\uFF09" : data.commitRules?.source === "default" ? "\u5DF2\u542F\u7528\u9ED8\u8BA4\u63D0\u4EA4\u89C4\u5219" : data.commitRules?.sourceFiles.length ? `\u5DF2\u52A0\u8F7D\u89C4\u8303\uFF1A${data.commitRules.sourceFiles.join(", ")}` : "\u672A\u53D1\u73B0 AGENTS.md\uFF08\u9ED8\u8BA4 Conventional Commits\uFF09";
  return [
    `\u4ED3\u5E93\uFF1A${data.repo.repoName} (${data.repo.repoRoot})`,
    `\u5206\u652F\uFF1A${data.repo.branch}${data.repo.upstream ? ` -> ${data.repo.upstream} (\u2191${data.repo.ahead} \u2193${data.repo.behind})` : ""}`,
    `\u672A\u63D0\u4EA4\u6587\u4EF6\uFF1A${data.repo.files.length} \u4E2A | ${ruleSummary}`,
    ...sessionLines.length > 0 ? ["\u4F1A\u8BDD\u5206\u7EC4\uFF1A", ...sessionLines] : ["\u5DE5\u4F5C\u533A\u5E72\u51C0\uFF0C\u6682\u65E0\u672A\u63D0\u4EA4\u6539\u52A8\u3002"]
  ].join("\n");
}
async function syncRepoTrackingAfterGitWrite(store, repoRoot) {
  await store.withRepoLock(repoRoot, async () => {
    const status = await getRepoStatus(repoRoot);
    const head = status.isInitialCommit ? "" : (await runGit(repoRoot, ["rev-parse", "HEAD"])).stdout.trim();
    const dirtyPaths = new Set(status.files.map((f) => f.path));
    store.pruneCleanSessionFiles(repoRoot, dirtyPaths);
    const prev = store.getSnapshot(repoRoot);
    const headChanged = prev.head !== void 0 && prev.head !== head;
    const nextFiles = /* @__PURE__ */ Object.create(null);
    for (const [relPath, info] of Object.entries(prev.files)) {
      if (!dirtyPaths.has(relPath)) continue;
      nextFiles[relPath] = headChanged ? { status: info.status, mtimeMs: info.mtimeMs, size: info.size } : info;
    }
    store.saveSnapshot(repoRoot, {
      head,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      files: nextFiles
    });
  });
}
async function handleToolCall(store, name, rawArgs = {}, ctx = {}) {
  try {
    const panelRead = name === "open_git_panel" || name === "app_refresh_state";
    if (panelRead && !rawArgs.repoPath && !ctx.conversationId && !ctx.projectId && !ctx.roots?.length && !ctx.metaWorkspacePaths?.length) {
      ctx = { ...ctx, conversationId: lastViewedConversationId() };
    }
    if (name === "open_git_panel") {
      const repoPath = typeof rawArgs.repoPath === "string" ? rawArgs.repoPath : void 0;
      const tab = typeof rawArgs.tab === "string" ? rawArgs.tab : void 0;
      const data = await buildPanelData(store, {
        repoPath,
        tab,
        persistSelection: Boolean(repoPath),
        ctx
      });
      return {
        content: [{ type: "text", text: summarizePanelText(data) }],
        structuredContent: data
      };
    }
    if (name === "app_refresh_state") {
      if (rawArgs.contextOnly === true) {
        return {
          content: [],
          structuredContent: { activeConversationId: getActiveConversationId(store, void 0, ctx) }
        };
      }
      const repoPath = typeof rawArgs.repoPath === "string" ? rawArgs.repoPath : void 0;
      const persistSelection = rawArgs.persistRepo === true && Boolean(repoPath);
      const data = await buildPanelData(store, { repoPath, persistSelection, ctx });
      if (data.repo && typeof rawArgs.requestId === "string") {
        data.draft = store.getDraftReply(data.repo.repoRoot, rawArgs.requestId);
      }
      return {
        content: [{ type: "text", text: summarizePanelText(data) }],
        structuredContent: data
      };
    }
    if (name === "git_status") {
      const repoPath = typeof rawArgs.repoPath === "string" ? rawArgs.repoPath : void 0;
      const conversationId = typeof rawArgs.conversationId === "string" ? rawArgs.conversationId : void 0;
      const data = await buildPanelData(store, { repoPath, conversationId, ctx });
      return {
        content: [{ type: "text", text: summarizePanelText(data) }],
        structuredContent: {
          repo: data.repo,
          activeConversationId: data.activeConversationId,
          sessions: data.sessions,
          commitRules: data.commitRules
        }
      };
    }
    if (name === "app_update_prefs" || name === "app_test_openai") {
      const patch = {};
      if (rawArgs.locale !== void 0) {
        const requestedLocale = UI_LOCALES.find((l) => l === rawArgs.locale);
        if (!requestedLocale) {
          return { isError: true, content: [{ type: "text", text: "\u65E0\u6548\u7684\u754C\u9762\u8BED\u8A00\u3002" }] };
        }
        patch.locale = requestedLocale;
      }
      if (rawArgs.generationMode !== void 0) {
        const mode = GENERATION_MODES.find((m) => m === rawArgs.generationMode);
        if (!mode) throw new Error("\u65E0\u6548\u7684\u63D0\u4EA4\u4FE1\u606F\u751F\u6210\u65B9\u5F0F");
        patch.generationMode = mode;
      }
      if (typeof rawArgs.cliModel === "string") patch.cliModel = rawArgs.cliModel.trim() || void 0;
      const apiKey = typeof rawArgs.openaiApiKey === "string" ? rawArgs.openaiApiKey.trim() : void 0;
      if (name === "app_test_openai" || patch.generationMode === "openai" || apiKey !== void 0 || rawArgs.openaiBaseUrl !== void 0 || rawArgs.openaiModel !== void 0) {
        const baseUrl = normalizeApiUrl(typeof rawArgs.openaiBaseUrl === "string" ? rawArgs.openaiBaseUrl.trim() : "");
        const model = typeof rawArgs.openaiModel === "string" ? rawArgs.openaiModel.trim() : "";
        if (!model) throw new Error("\u8BF7\u586B\u5199\u6A21\u578B\u540D\u79F0");
        if (name === "app_test_openai") {
          await chatCompletion({ baseUrl, model, apiKey: apiKey ?? store.getOpenaiKey(baseUrl) }, "Reply only OK.", 15e3);
          return { content: [{ type: "text", text: "\u6A21\u578B\u8FDE\u63A5\u6210\u529F" }] };
        }
        patch.openaiBaseUrl = baseUrl;
        patch.openaiModel = model;
      }
      let commitRules;
      if (typeof rawArgs.includeSessionTrailer === "boolean") {
        patch.includeSessionTrailer = rawArgs.includeSessionTrailer;
      }
      if (typeof rawArgs.autoUpdate === "boolean") {
        patch.autoUpdate = rawArgs.autoUpdate;
      }
      if (rawArgs.lastSelectedRepo === null || rawArgs.lastSelectedRepo === "") {
        patch.lastSelectedRepo = void 0;
      } else if (typeof rawArgs.lastSelectedRepo === "string") {
        patch.lastSelectedRepo = rawArgs.lastSelectedRepo;
      }
      if (typeof rawArgs.customCommitRules === "string") {
        patch.customCommitRules = rawArgs.customCommitRules.trim() || void 0;
      }
      const requestedSource = COMMIT_RULE_SOURCES.find((source) => source === rawArgs.commitRuleSource);
      if (rawArgs.commitRuleSource !== void 0 && !requestedSource) {
        return { isError: true, content: [{ type: "text", text: "\u65E0\u6548\u7684\u63D0\u4EA4\u89C4\u5219\u6765\u6E90\u3002" }] };
      }
      if (requestedSource) patch.commitRuleSource = requestedSource;
      if (requestedSource || typeof rawArgs.customCommitRules === "string") {
        const repoRoot2 = typeof rawArgs.repoPath === "string" && rawArgs.repoPath ? await findRepoRoot(rawArgs.repoPath) : null;
        const files = repoRoot2 ? (await getRepoStatus(repoRoot2)).files.map((file) => file.path) : [];
        const nextPrefs = { ...store.getPrefs(), ...patch };
        const source = getCommitRuleSource(nextPrefs);
        if (source === "global" && !nextPrefs.customCommitRules?.trim()) {
          return { isError: true, content: [{ type: "text", text: "\u8BF7\u5148\u586B\u5199\u5168\u5C40\u63D0\u4EA4\u89C4\u5219\u3002" }] };
        }
        commitRules = (source === "project" || source === "history") && !repoRoot2 ? null : await resolveRulesForRepo(repoRoot2, files, nextPrefs);
      }
      const prefs = store.updatePrefs(patch, apiKey);
      return {
        content: [{ type: "text", text: "\u504F\u597D\u5DF2\u4FDD\u5B58\u3002" }],
        structuredContent: { prefs, ...commitRules === void 0 ? {} : { commitRules } }
      };
    }
    if (name === "app_check_update") {
      const force = rawArgs.force === true;
      const autoApply = rawArgs.autoApply === true;
      const update = await checkForUpdates(store, { force, autoApply }, ctx.updaterOptions);
      const summary = update.status === "updated" ? `\u5DF2\u81EA\u52A8\u66F4\u65B0\u81F3 ${update.latestVersion ?? update.currentVersion}\uFF0C\u91CD\u542F\u63D2\u4EF6\u670D\u52A1\u540E\u751F\u6548\u3002` : update.status === "available" ? `\u53D1\u73B0\u65B0\u7248\u672C ${update.latestVersion ?? update.latestCommit ?? ""}\u3002` : update.status === "error" ? `\u68C0\u67E5\u66F4\u65B0\u5931\u8D25\uFF1A${update.message ?? "\u672A\u77E5\u9519\u8BEF"}` : `\u5F53\u524D\u5DF2\u662F\u6700\u65B0\u7248\u672C (${update.currentVersion})\u3002`;
      return {
        content: [{ type: "text", text: summary }],
        structuredContent: { update }
      };
    }
    if (name === "app_apply_update") {
      const update = await applyUpdate(store, ctx.updaterOptions);
      if (update.status === "error") {
        return {
          isError: true,
          content: [{ type: "text", text: `\u66F4\u65B0\u5931\u8D25\uFF1A${update.message ?? "\u672A\u77E5\u9519\u8BEF"}` }],
          structuredContent: { update }
        };
      }
      const summary = update.status === "updated" ? `\u5DF2\u66F4\u65B0\u81F3 ${update.latestVersion ?? update.currentVersion}\uFF0C\u91CD\u542F\u63D2\u4EF6\u670D\u52A1\u6216\u91CD\u65B0\u6253\u5F00\u9762\u677F\u540E\u751F\u6548\u3002` : update.status === "available" && update.skipReason ? "\u68C0\u6D4B\u5230\u66F4\u65B0\uFF0C\u4F46\u5F53\u524D\u73AF\u5883\u4E0D\u6EE1\u8DB3\u5B89\u5168\u81EA\u52A8\u66F4\u65B0\u6761\u4EF6\uFF0C\u672A\u6539\u52A8\u672C\u5730\u6587\u4EF6\u3002" : `\u5F53\u524D\u5DF2\u662F\u6700\u65B0\u7248\u672C (${update.currentVersion})\u3002`;
      return {
        content: [{ type: "text", text: summary }],
        structuredContent: { update }
      };
    }
    if (name === "app_restart_server") {
      ctx.requestRestart?.();
      return {
        content: [{ type: "text", text: "\u6B63\u5728\u91CD\u542F\u63D2\u4EF6\u670D\u52A1\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u9762\u677F\u4EE5\u52A0\u8F7D\u65B0\u7248\u672C\u3002" }],
        structuredContent: { restarting: true }
      };
    }
    const repoPathArg = typeof rawArgs.repoPath === "string" ? rawArgs.repoPath : void 0;
    const repoRoot = repoPathArg === void 0 ? await resolveTargetRepo(store, void 0, ctx) : fs8.existsSync(repoPathArg) ? await findRepoRoot(repoPathArg) : null;
    if (!repoRoot) {
      return {
        isError: true,
        content: [{ type: "text", text: "\u672A\u68C0\u6D4B\u5230\u6709\u6548\u7684 Git \u4ED3\u5E93\uFF0C\u8BF7\u4F20\u5165\u6709\u6548\u7684 repoPath\u3002" }]
      };
    }
    if (name === "git_commit_context") {
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId.trim() : void 0;
      const explicitFiles = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string" && x.trim().length > 0) : [];
      const status = await getRepoStatus(repoRoot);
      const activeConvId = getActiveConversationId(store, void 0, ctx);
      const groups = await store.buildSessionGroups(
        repoRoot,
        status.files,
        activeConvId,
        (id) => fetchConversationTitle(id)
      );
      let targetGroup;
      let targetFiles = explicitFiles;
      if (targetFiles.length === 0 && sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
        targetFiles = targetGroup ? targetGroup.files.map((f) => f.path) : [];
      } else if (targetFiles.length === 0) {
        const staged = status.files.filter((f) => f.staged).map((f) => f.path);
        const currentGroup = groups.find((g) => g.isCurrent);
        if (staged.length > 0) {
          targetFiles = staged;
        } else if (currentGroup && currentGroup.files.length > 0) {
          targetGroup = currentGroup;
          targetFiles = currentGroup.files.map((f) => f.path);
        } else {
          targetFiles = status.files.map((f) => f.path);
        }
      } else if (sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
      }
      const rules = await resolveRulesForRepo(repoRoot, targetFiles, store.getPrefs());
      const diff = targetFiles.length > 0 ? await getFilesCombinedDiff(repoRoot, targetFiles, 28 * 1024, rawArgs.stagedOnly === true) : "(\u6CA1\u6709\u68C0\u6D4B\u5230\u5F85\u63D0\u4EA4\u6539\u52A8)";
      const sharedWarnings = [];
      if (targetGroup) {
        for (const f of targetGroup.files) {
          if (targetFiles.includes(f.path) && f.sharedWith.length > 0) {
            sharedWarnings.push(`${f.path} \u540C\u65F6\u88AB\u5176\u4ED6\u4F1A\u8BDD\u4FEE\u6539 (${f.sharedWith.join(", ")})`);
          }
        }
      }
      const text = [
        `# Commit \u751F\u6210\u4E0A\u4E0B\u6587 (${path7.basename(repoRoot)})`,
        `- \u4ED3\u5E93\uFF1A${repoRoot}`,
        `- \u5206\u652F\uFF1A${status.branch}`,
        `- \u76EE\u6807\u4F1A\u8BDD\uFF1A${targetGroup ? `${targetGroup.title} (${targetGroup.conversationId})` : sessionId || "\u672A\u6307\u5B9A"}`,
        `- \u76EE\u6807\u6587\u4EF6 (${targetFiles.length})\uFF1A${targetFiles.join(", ") || "\u65E0"}`,
        ...sharedWarnings.length > 0 ? [`- \u26A0\uFE0F \u591A\u4F1A\u8BDD\u5171\u7528\u6587\u4EF6\u8B66\u544A\uFF1A
  ${sharedWarnings.join("\n  ")}`] : [],
        "",
        rules.source === "history" ? "## \u53C2\u8003\u7684\u5386\u53F2\u63D0\u4EA4" : "## \u751F\u6548\u7684\u63D0\u4EA4\u89C4\u5219",
        rules.rawExcerpt || "(\u9879\u76EE\u672A\u53D1\u73B0 AGENTS.md\uFF0C\u9ED8\u8BA4\u4F7F\u7528 Conventional Commits \u89C4\u8303)",
        "",
        "## \u53D8\u66F4 Diff",
        "```diff",
        diff,
        "```"
      ].join("\n");
      return {
        content: [{ type: "text", text }],
        structuredContent: {
          repoRoot,
          branch: status.branch,
          sessionId: targetGroup?.conversationId ?? sessionId ?? null,
          sessionTitle: targetGroup?.title ?? null,
          files: targetFiles,
          sharedWarnings,
          commitRules: rules,
          diff
        }
      };
    }
    if (name === "set_commit_draft") {
      const message = typeof rawArgs.message === "string" ? rawArgs.message.trim() : "";
      if (!message) {
        return { isError: true, content: [{ type: "text", text: "\u8349\u7A3F\u5185\u5BB9 message \u4E0D\u80FD\u4E3A\u7A7A\u3002" }] };
      }
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId : void 0;
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : void 0;
      const reply = {
        message,
        requestId: typeof rawArgs.requestId === "string" ? rawArgs.requestId : void 0,
        stagedOnly: rawArgs.stagedOnly === true,
        targetSessionId: sessionId,
        files,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        source: "ai"
      };
      if (reply.requestId) {
        store.saveDraftReply(repoRoot, reply);
        return { content: [{ type: "text", text: "\u8349\u7A3F\u5DF2\u8FD4\u56DE\u8BF7\u6C42\u9762\u677F" }], structuredContent: { draft: reply } };
      }
      store.saveDraft(repoRoot, reply);
      const panelData = await buildPanelData(store, {
        repoPath: repoRoot,
        tab: "changes",
        persistSelection: false,
        ctx
      });
      return {
        content: [
          {
            type: "text",
            text: `\u5DF2\u5C06 Commit \u8349\u7A3F\u5199\u5165\u4FA7\u8FB9\u680F\u9762\u677F\uFF1A

${message}`
          }
        ],
        structuredContent: panelData
      };
    }
    if (name === "app_generate_ai_draft") {
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId.trim() : void 0;
      const explicitFiles = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string" && x.trim().length > 0) : [];
      const status = await getRepoStatus(repoRoot);
      const activeConvId = getActiveConversationId(store, void 0, ctx);
      const groups = await store.buildSessionGroups(
        repoRoot,
        status.files,
        activeConvId,
        (id) => fetchConversationTitle(id)
      );
      let targetGroup;
      let targetFiles = explicitFiles;
      if (targetFiles.length === 0 && sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
        targetFiles = targetGroup ? targetGroup.files.map((f) => f.path) : [];
      } else if (targetFiles.length === 0) {
        const staged = status.files.filter((f) => f.staged).map((f) => f.path);
        const currentGroup = groups.find((g) => g.isCurrent);
        if (staged.length > 0) {
          targetFiles = staged;
        } else if (currentGroup && currentGroup.files.length > 0) {
          targetGroup = currentGroup;
          targetFiles = currentGroup.files.map((f) => f.path);
        } else {
          targetFiles = status.files.map((f) => f.path);
        }
      } else if (sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
      }
      if (targetFiles.length === 0) {
        return {
          isError: true,
          content: [{ type: "text", text: "\u5F53\u524D\u6CA1\u6709\u53EF\u4F9B\u751F\u6210 Commit \u7684\u672A\u63D0\u4EA4\u6539\u52A8\u3002" }]
        };
      }
      const prefs = store.getPrefs();
      const mode = prefs.generationMode ?? "auto";
      if (rawArgs.generationMode !== void 0 && rawArgs.generationMode !== mode || mode === "openai" && rawArgs.openaiBaseUrl !== void 0 && rawArgs.openaiBaseUrl !== prefs.openaiBaseUrl) {
        throw new Error("\u751F\u6210\u8BBE\u7F6E\u5DF2\u5728\u5176\u4ED6\u9762\u677F\u66F4\u6539\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
      }
      const rules = await resolveRulesForRepo(repoRoot, targetFiles, prefs);
      const diff = ctx.selectedDiff ?? await getFilesCombinedDiff(repoRoot, targetFiles, 14 * 1024, rawArgs.stagedOnly === true);
      const aiRes = await generateAiCommitDraft({
        repoRoot,
        branch: status.branch,
        files: targetFiles,
        commitRules: rules,
        diff,
        sessionTitle: targetGroup && !targetGroup.isUnassigned ? targetGroup.title : void 0
      }, {
        mode,
        cliModel: mode === "cli" ? prefs.cliModel : void 0,
        openai: mode === "openai" && prefs.openaiBaseUrl && prefs.openaiModel ? {
          baseUrl: prefs.openaiBaseUrl,
          model: prefs.openaiModel,
          apiKey: store.getOpenaiKey(prefs.openaiBaseUrl)
        } : void 0
      });
      if (aiRes.ok) {
        const draft = {
          message: aiRes.message,
          requestId: typeof rawArgs.requestId === "string" ? rawArgs.requestId : void 0,
          stagedOnly: rawArgs.stagedOnly === true,
          targetSessionId: sessionId,
          files: targetFiles,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
          source: "ai"
        };
        if (!draft.requestId) store.saveDraft(repoRoot, draft);
        return {
          content: [{ type: "text", text: aiRes.message }],
          structuredContent: {
            ok: true,
            draft,
            model: aiRes.model,
            provider: aiRes.provider
          }
        };
      }
      return {
        content: [{ type: "text", text: aiRes.reason }],
        structuredContent: {
          ok: false,
          reason: aiRes.reason,
          repoRoot,
          targetFiles,
          sessionId: sessionId ?? null
        }
      };
    }
    if (name === "app_save_draft") {
      const message = typeof rawArgs.message === "string" ? rawArgs.message : "";
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId : void 0;
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : void 0;
      let updatedAt = null;
      if (!message.trim()) {
        store.saveDraft(repoRoot, null);
      } else {
        updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        store.saveDraft(repoRoot, {
          message,
          stagedOnly: rawArgs.stagedOnly === true,
          targetSessionId: sessionId,
          files,
          updatedAt,
          source: "user"
        });
      }
      return {
        content: [{ type: "text", text: updatedAt ? "\u8349\u7A3F\u5DF2\u4FDD\u5B58" : "\u8349\u7A3F\u5DF2\u6E05\u7A7A" }],
        structuredContent: { ok: true, updatedAt }
      };
    }
    if (name === "app_generate_fast_draft") {
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId.trim() : void 0;
      const explicitFiles = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string" && x.trim().length > 0) : [];
      const status = await getRepoStatus(repoRoot);
      const activeConvId = getActiveConversationId(store, void 0, ctx);
      const groups = await store.buildSessionGroups(
        repoRoot,
        status.files,
        activeConvId,
        (id) => fetchConversationTitle(id)
      );
      let group;
      if (sessionId) {
        group = groups.find((g) => g.conversationId === sessionId);
      } else if (explicitFiles.length > 0) {
        const matchingGroups = groups.filter(
          (g) => !g.isUnassigned && explicitFiles.every((filePath) => g.files.some((f) => f.path === filePath))
        );
        if (matchingGroups.length === 1) {
          group = matchingGroups[0];
        } else {
          const currentGroup = matchingGroups.find((g) => g.isCurrent);
          if (currentGroup) {
            group = currentGroup;
          }
        }
      } else {
        group = groups.find((g) => g.isCurrent) ?? groups[0];
      }
      const fileSet = new Set(
        explicitFiles.length > 0 ? explicitFiles : group ? group.files.map((f) => f.path) : status.files.map((f) => f.path)
      );
      const selectedEntries = status.files.filter((f) => fileSet.has(f.path)).map(
        (file) => rawArgs.stagedOnly === true ? { ...file, unstaged: false, workTreeStatus: " ", statusCode: file.indexStatus } : file
      );
      const rules = await resolveRulesForRepo(repoRoot, Array.from(fileSet), store.getPrefs());
      const draftMessage = generateRuleBasedDraft(selectedEntries, rules, {
        title: group && !group.isUnassigned ? group.title : void 0,
        userInput: group?.subtitle,
        branch: status.branch
      });
      const draft = {
        message: draftMessage,
        stagedOnly: rawArgs.stagedOnly === true,
        targetSessionId: sessionId ?? (group && !group.isUnassigned ? group.conversationId : void 0),
        files: Array.from(fileSet),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        source: "rule"
      };
      store.saveDraft(repoRoot, draft);
      return {
        content: [{ type: "text", text: draftMessage }],
        structuredContent: { draft, commitRules: rules }
      };
    }
    if (name === "git_commit") {
      const message = typeof rawArgs.message === "string" ? rawArgs.message : "";
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId.trim() : void 0;
      const explicitFiles = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string" && x.trim().length > 0) : [];
      const stageAllFlag = rawArgs.stageAll === true;
      const amend = rawArgs.amend === true;
      let filesToCommit = explicitFiles;
      if (filesToCommit.length === 0 && sessionId) {
        const resolved = await resolveFilesForSession(store, repoRoot, sessionId, ctx);
        filesToCommit = resolved.files;
        if (filesToCommit.length === 0) {
          return {
            isError: true,
            content: [{ type: "text", text: `\u4F1A\u8BDD ${sessionId} \u5F53\u524D\u6CA1\u6709\u53EF\u63D0\u4EA4\u7684\u672A\u63D0\u4EA4\u6539\u52A8\u3002` }]
          };
        }
      }
      const prefs = store.getPrefs();
      const expectedStaged = Array.isArray(rawArgs.expectedStaged) ? rawArgs.expectedStaged.map(String) : void 0;
      const rules = resolveCommitRules(repoRoot, expectedStaged ?? filesToCommit, prefs);
      const requestedTrailer = typeof rawArgs.includeSessionTrailer === "boolean" ? rawArgs.includeSessionTrailer : prefs.includeSessionTrailer && rules.allowSessionTrailer;
      const wantTrailer = requestedTrailer && (rules.source !== "global" || rules.allowSessionTrailer);
      const trailerId = wantTrailer && sessionId && sessionId !== "unassigned" ? sessionId : wantTrailer && !sessionId ? getActiveConversationId(store, void 0, ctx) ?? void 0 : void 0;
      const result = await commitFiles(repoRoot, {
        message,
        files: filesToCommit.length > 0 ? filesToCommit : void 0,
        stageAll: stageAllFlag,
        expectedStaged,
        amend,
        sessionTrailer: trailerId
      });
      store.saveDraft(repoRoot, null);
      await syncRepoTrackingAfterGitWrite(store, repoRoot).catch(() => void 0);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [
          {
            type: "text",
            text: `\u63D0\u4EA4\u6210\u529F [${result.shortHash}] ${result.subject}\uFF08\u5171 ${result.committedFiles.length} \u4E2A\u6587\u4EF6\uFF09`
          }
        ],
        structuredContent: {
          commit: result,
          panelData
        }
      };
    }
    if (name === "git_stage") {
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : [];
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId : void 0;
      if (rawArgs.all === true) {
        await stageAll(repoRoot);
      } else if (files.length > 0) {
        await stageFiles(repoRoot, files);
      } else if (sessionId) {
        const resolved = await resolveFilesForSession(store, repoRoot, sessionId, ctx);
        await stageFiles(repoRoot, resolved.files);
      } else {
        return { isError: true, content: [{ type: "text", text: "\u8BF7\u63D0\u4F9B files\u3001sessionId \u6216 all: true\u3002" }] };
      }
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [{ type: "text", text: "\u6682\u5B58\u5B8C\u6210\u3002" }],
        structuredContent: { panelData }
      };
    }
    if (name === "git_unstage") {
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : [];
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId : void 0;
      if (rawArgs.all === true) {
        await unstageAll(repoRoot);
      } else if (files.length > 0) {
        await unstageFiles(repoRoot, files);
      } else if (sessionId) {
        const resolved = await resolveFilesForSession(store, repoRoot, sessionId, ctx);
        await unstageFiles(repoRoot, resolved.files);
      } else {
        return { isError: true, content: [{ type: "text", text: "\u8BF7\u63D0\u4F9B files\u3001sessionId \u6216 all: true\u3002" }] };
      }
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [{ type: "text", text: "\u5DF2\u53D6\u6D88\u6682\u5B58\u3002" }],
        structuredContent: { panelData }
      };
    }
    if (name === "git_branch") {
      const action = String(rawArgs.action ?? "list");
      const branchName = typeof rawArgs.name === "string" ? rawArgs.name : "";
      if (action === "checkout") {
        await checkoutBranch(repoRoot, branchName, false);
      } else if (action === "create") {
        await checkoutBranch(repoRoot, branchName, true);
      } else if (action === "delete") {
        if (rawArgs.confirm !== true) {
          return {
            isError: true,
            content: [{ type: "text", text: "\u5220\u9664\u5206\u652F\u9700\u8981\u663E\u5F0F\u4F20\u5165 confirm: true\u3002" }]
          };
        }
        try {
          await deleteBranch(repoRoot, branchName, rawArgs.force === true);
        } catch (err) {
          if (err instanceof BranchNotMergedError) {
            return {
              isError: true,
              content: [{ type: "text", text: err.message }],
              structuredContent: { code: err.code, branch: err.branch, unmerged: true }
            };
          }
          throw err;
        }
      }
      const branches = await listBranches(repoRoot);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      const text = action === "list" ? branches.map((b) => `${b.current ? "* " : "  "}${b.name}`).join("\n") : `\u5206\u652F\u64CD\u4F5C (${action} ${branchName}) \u5DF2\u5B8C\u6210\u3002`;
      return {
        content: [{ type: "text", text }],
        structuredContent: { branches, panelData }
      };
    }
    if (name === "git_sync") {
      const action = String(rawArgs.action ?? "fetch");
      let output = "";
      if (action === "fetch") output = await fetchRemote(repoRoot);
      else if (action === "pull") output = await pullRemote(repoRoot);
      else if (action === "push") output = await pushRemote(repoRoot, rawArgs.setUpstream === true);
      else return { isError: true, content: [{ type: "text", text: `\u4E0D\u652F\u6301\u7684\u540C\u6B65\u52A8\u4F5C\uFF1A${action}` }] };
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [{ type: "text", text: output }],
        structuredContent: { message: output, panelData }
      };
    }
    if (name === "git_stash") {
      const action = String(rawArgs.action ?? "list");
      let output = "";
      if (action === "push") {
        output = await pushStash(
          repoRoot,
          typeof rawArgs.message === "string" ? rawArgs.message : void 0,
          rawArgs.includeUntracked !== false
        );
      } else if (action === "pop") {
        output = await popStash(repoRoot, typeof rawArgs.ref === "string" ? rawArgs.ref : "stash@{0}");
      } else if (action === "drop") {
        output = await dropStash(repoRoot, String(rawArgs.ref ?? ""));
      }
      const stashes = await listStashes(repoRoot);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [
          {
            type: "text",
            text: action === "list" ? stashes.length > 0 ? stashes.map((s) => `${s.ref}: ${s.message}`).join("\n") : "\u5F53\u524D\u6CA1\u6709 Stash \u8BB0\u5F55\u3002" : output
          }
        ],
        structuredContent: { stashes, message: output, panelData }
      };
    }
    if (name === "git_log") {
      const limit = typeof rawArgs.limit === "number" ? rawArgs.limit : 25;
      const logs = await getLog(repoRoot, limit);
      const text = logs.length > 0 ? logs.map(
        (l) => `${l.shortHash} ${l.subject} (${l.author}, ${l.date})${l.sessionId ? ` [session:${l.sessionId.slice(0, 8)}]` : ""}`
      ).join("\n") : "\u6682\u65E0\u63D0\u4EA4\u5386\u53F2\u3002";
      return {
        content: [{ type: "text", text }],
        structuredContent: { logs }
      };
    }
    if (name === "app_file_diff") {
      const filePath = String(rawArgs.filePath ?? "");
      const staged = rawArgs.staged === true;
      const diff = await getFileDiff(repoRoot, filePath, { staged });
      return {
        content: [{ type: "text", text: diff }],
        structuredContent: { filePath, staged, diff }
      };
    }
    if (name === "app_commit_detail") {
      const hash2 = String(rawArgs.hash ?? "");
      const detail = await getCommitDetail(repoRoot, hash2);
      return {
        content: [{ type: "text", text: detail }],
        structuredContent: { hash: hash2, detail }
      };
    }
    if (name === "app_revert_commit") {
      if (rawArgs.confirm !== true) {
        return {
          isError: true,
          content: [{ type: "text", text: "\u8FD8\u539F\u63D0\u4EA4\u9700\u8981\u663E\u5F0F\u786E\u8BA4\uFF08confirm: true\uFF09\uFF0C\u672C\u6B21\u672A\u6267\u884C\u3002" }]
        };
      }
      const hash2 = String(rawArgs.hash ?? "");
      const result = await revertCommit(repoRoot, hash2);
      await syncRepoTrackingAfterGitWrite(store, repoRoot).catch(() => void 0);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [
          {
            type: "text",
            text: `\u5DF2\u8FD8\u539F ${hash2.slice(0, 7)} \u2192 \u65B0\u63D0\u4EA4 [${result.shortHash}] ${result.subject}`
          }
        ],
        structuredContent: { ...result, panelData }
      };
    }
    if (name === "app_reset_commit") {
      const mode = rawArgs.mode === "soft" || rawArgs.mode === "hard" ? rawArgs.mode : "mixed";
      if (rawArgs.confirm !== true) {
        return {
          isError: true,
          content: [{ type: "text", text: "\u91CD\u7F6E\u5206\u652F\u9700\u8981\u663E\u5F0F\u786E\u8BA4\uFF08confirm: true\uFF09\uFF0C\u672C\u6B21\u672A\u6267\u884C\u3002" }]
        };
      }
      if (mode === "hard" && rawArgs.confirmHard !== true) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "hard \u91CD\u7F6E\u4F1A\u4E22\u5F03\u672A\u63D0\u4EA4\u7684\u6539\u52A8\uFF0C\u9700\u8981 confirmHard: true\uFF08\u5148\u8BA9\u7528\u6237\u770B\u5230\u5C06\u88AB\u4E22\u5F03\u7684\u6587\u4EF6\u5217\u8868\uFF09\u3002"
            }
          ]
        };
      }
      const hash2 = String(rawArgs.hash ?? "");
      const result = await resetToCommit(repoRoot, hash2, mode, Array.isArray(rawArgs.expectedLoss) ? rawArgs.expectedLoss.map(String) : void 0);
      await syncRepoTrackingAfterGitWrite(store, repoRoot).catch(() => void 0);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      const lost = result.lostFiles.length > 0 ? `\uFF0C\u4E22\u5F03\u4E86 ${result.lostFiles.length} \u4E2A\u6587\u4EF6\u7684\u672A\u63D0\u4EA4\u6539\u52A8` : "";
      return {
        content: [
          { type: "text", text: `\u5DF2\u5C06 ${mode} \u91CD\u7F6E\u5230 ${result.shortHash}${lost}\u3002` }
        ],
        structuredContent: { ...result, mode, panelData }
      };
    }
    if (name === "app_preview_reset") {
      const hash2 = String(rawArgs.hash ?? "");
      const preview = await previewResetLoss(repoRoot, hash2);
      return {
        content: [
          {
            type: "text",
            text: preview.collisions.length > 0 ? "\u786C\u91CD\u7F6E\u5DF2\u963B\u6B62\uFF0C\u5B58\u5728\u8DEF\u5F84\u51B2\u7A81\uFF1A" + preview.collisions.join("\u3001") : preview.files.length > 0 ? `hard \u91CD\u7F6E\u4F1A\u4E22\u5F03\u8FD9\u4E9B\u6587\u4EF6\u7684\u672A\u63D0\u4EA4\u6539\u52A8\uFF1A${preview.files.join("\u3001")}` : "hard \u91CD\u7F6E\u4E0D\u4F1A\u4E22\u5F03\u4EFB\u4F55\u672A\u63D0\u4EA4\u7684\u6539\u52A8\u3002"
          }
        ],
        structuredContent: { hash: hash2, ...preview }
      };
    }
    if (name === "app_create_tag") {
      if (rawArgs.confirm !== true) {
        return {
          isError: true,
          content: [{ type: "text", text: "\u521B\u5EFA\u6807\u7B7E\u9700\u8981\u663E\u5F0F\u786E\u8BA4\uFF08confirm: true\uFF09\uFF0C\u672C\u6B21\u672A\u6267\u884C\u3002" }]
        };
      }
      const name_ = String(rawArgs.name ?? "");
      const hash2 = String(rawArgs.hash ?? "");
      const message = typeof rawArgs.message === "string" ? rawArgs.message : void 0;
      const result = await createTag(repoRoot, name_, hash2, { message });
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [
          {
            type: "text",
            text: `\u5DF2\u521B\u5EFA${message?.trim() ? "\u9644\u6CE8" : "\u8F7B\u91CF"}\u6807\u7B7E ${result.name} \u2192 ${result.shortHash}`
          }
        ],
        structuredContent: { ...result, panelData }
      };
    }
    if (name === "app_commit_log") {
      const ref = typeof rawArgs.ref === "string" ? rawArgs.ref : void 0;
      const limit = typeof rawArgs.limit === "number" ? rawArgs.limit : 60;
      const skip = typeof rawArgs.skip === "number" ? rawArgs.skip : 0;
      const logs = await getLog(repoRoot, limit, { ref, skip });
      return {
        content: [
          { type: "text", text: logs.length > 0 ? `\u5DF2\u8BFB\u53D6 ${logs.length} \u6761\u63D0\u4EA4` : "\u8BE5\u5F15\u7528\u4E0B\u6CA1\u6709\u63D0\u4EA4\u3002" }
        ],
        structuredContent: { ref: ref ?? "HEAD", logs }
      };
    }
    if (name === "app_commit_summary") {
      const hash2 = String(rawArgs.hash ?? "");
      const summary = await getCommitSummary(repoRoot, hash2);
      const text = summary.files.length > 0 ? `[${summary.hash.slice(0, 7)}] ${summary.files.length} \u4E2A\u6587\u4EF6${summary.additions > 0 ? ` +${summary.additions}` : ""}${summary.deletions > 0 ? ` \u2212${summary.deletions}` : ""}${summary.hasBinary ? "\uFF08\u542B\u4E8C\u8FDB\u5236\u6587\u4EF6\uFF09" : ""}${summary.truncated ? "\uFF08\u5217\u8868\u5DF2\u622A\u65AD\uFF09" : ""}` : "\u8BE5\u63D0\u4EA4\u6CA1\u6709\u6587\u4EF6\u53D8\u66F4\u3002";
      return {
        content: [{ type: "text", text }],
        structuredContent: summary
      };
    }
    if (name === "app_commit_file_diff") {
      const hash2 = String(rawArgs.hash ?? "");
      const filePath = String(rawArgs.filePath ?? "");
      const origPath = typeof rawArgs.origPath === "string" ? rawArgs.origPath : void 0;
      const diff = await getCommitFileDiff(repoRoot, hash2, { path: filePath, origPath });
      return {
        content: [{ type: "text", text: diff }],
        structuredContent: { hash: hash2, filePath, origPath: origPath ?? null, diff }
      };
    }
    if (name === "app_discard_files") {
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : [];
      const side = rawArgs.side === "all" ? "all" : "worktree";
      await discardFiles(repoRoot, files, { side });
      await syncRepoTrackingAfterGitWrite(store, repoRoot).catch(() => void 0);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [
          {
            type: "text",
            text: side === "all" ? `\u5DF2\u653E\u5F03 ${files.length} \u4E2A\u6587\u4EF6\u7684\u5DE5\u4F5C\u533A\u4E0E\u6682\u5B58\u533A\u6539\u52A8\u3002` : `\u5DF2\u653E\u5F03 ${files.length} \u4E2A\u6587\u4EF6\u7684\u5DE5\u4F5C\u533A\u6539\u52A8\uFF08\u6682\u5B58\u533A\u5FEB\u7167\u4FDD\u7559\uFF09\u3002`
          }
        ],
        structuredContent: { panelData, side }
      };
    }
    if (name === "app_reassign_files") {
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : [];
      const targetSessionId = rawArgs.targetSessionId === null || rawArgs.targetSessionId === "" ? null : typeof rawArgs.targetSessionId === "string" ? rawArgs.targetSessionId : null;
      store.reassignFilesToSession(repoRoot, files, targetSessionId);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [{ type: "text", text: "\u5DF2\u66F4\u65B0\u6587\u4EF6\u4F1A\u8BDD\u5F52\u5C5E\u3002" }],
        structuredContent: { panelData }
      };
    }
    return {
      isError: true,
      content: [{ type: "text", text: `\u672A\u77E5\u5DE5\u5177\uFF1A${name}` }]
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      isError: true,
      content: [{ type: "text", text: `\u64CD\u4F5C\u5931\u8D25\uFF1A${msg}` }]
    };
  }
}

// src/overview/commit.ts
var busy = /* @__PURE__ */ new Set();
function overviewText(locale) {
  return locale === "en" ? {
    conflicts: "Resolve merge conflicts first",
    detached: "HEAD is detached; switch to a branch first",
    noChanges: "No committable changes in this session",
    noAllChanges: "No committable changes in this repository",
    overlap: (file) => `Overlapping edits in ${file}; confirm in the Git panel`,
    sharedNoHistory: (file) => `Shared file ${file} has no line history; confirm in the Git panel`,
    renameOrPartial: "Renamed or partially staged files detected; confirm scope in the Git panel",
    initialOtherStaged: "Initial commit includes other staged files; confirm scope in the Git panel",
    specialFile: "Special files detected; confirm scope in the Git panel",
    invalidSession: "Unable to identify the current session",
    noRepo: "No Git repository found for this session",
    repoBusy: "Generation, commit, or push already in progress for this repository",
    noCommitsToPush: "No commits to push on this branch",
    noRemote: "No remote configured for this repository",
    sessionModeUnsupported: "Quick commit needs background generation; select Auto or a background model in Git Settings",
    generating: (branch, n) => `${branch} \xB7 Generating commit message for ${n} ${n === 1 ? "file" : "files"}\u2026`,
    generatingAll: (branch, n) => `${branch} \xB7 Generating commit message for all ${n} ${n === 1 ? "file" : "files"}\u2026`,
    generateFailed: "Generation failed; please try again",
    changedDuringRun: "Session or changes changed during generation; commit cancelled",
    committing: (branch, n) => `${branch} \xB7 Committing ${n} ${n === 1 ? "file" : "files"}\u2026`,
    committingAll: (branch, n) => `${branch} \xB7 Committing all ${n} ${n === 1 ? "file" : "files"}\u2026`,
    pushing: (branch, setUpstream) => setUpstream ? `${branch} \xB7 Pushing and setting upstream\u2026` : `${branch} \xB7 Pushing\u2026`
  } : {
    conflicts: "\u8BF7\u5148\u89E3\u51B3\u5408\u5E76\u51B2\u7A81",
    detached: "HEAD \u5DF2\u6E38\u79BB\uFF0C\u8BF7\u5148\u5207\u6362\u5230\u5206\u652F",
    noChanges: "\u672C\u4F1A\u8BDD\u6682\u65E0\u53EF\u63D0\u4EA4\u7684\u6539\u52A8",
    noAllChanges: "\u5F53\u524D\u4ED3\u5E93\u6682\u65E0\u53EF\u63D0\u4EA4\u7684\u6539\u52A8",
    overlap: (file) => `${file} \u6709\u91CD\u53E0\u7F16\u8F91\uFF0C\u8BF7\u5728 Git \u9762\u677F\u786E\u8BA4`,
    sharedNoHistory: (file) => `\u5171\u7528\u6587\u4EF6 ${file} \u7F3A\u5C11\u9010\u884C\u8BB0\u5F55\uFF0C\u8BF7\u5728 Git \u9762\u677F\u786E\u8BA4`,
    renameOrPartial: "\u6709\u91CD\u547D\u540D\u6216\u90E8\u5206\u6682\u5B58\u7684\u6587\u4EF6\uFF0C\u8BF7\u5728 Git \u9762\u677F\u786E\u8BA4\u8303\u56F4",
    initialOtherStaged: "\u9996\u6B21\u63D0\u4EA4\u542B\u5176\u4ED6\u6682\u5B58\u6587\u4EF6\uFF0C\u8BF7\u5728 Git \u9762\u677F\u786E\u8BA4\u8303\u56F4",
    specialFile: "\u7279\u6B8A\u6587\u4EF6\u8BF7\u5728 Git \u9762\u677F\u786E\u8BA4\u8303\u56F4",
    invalidSession: "\u65E0\u6CD5\u8BC6\u522B\u5F53\u524D\u4F1A\u8BDD",
    noRepo: "\u672A\u627E\u5230\u672C\u4F1A\u8BDD\u7684 Git \u4ED3\u5E93",
    repoBusy: "\u6B64\u4ED3\u5E93\u6B63\u5728\u751F\u6210\u3001\u63D0\u4EA4\u6216\u63A8\u9001\uFF0C\u8BF7\u7A0D\u5019",
    noCommitsToPush: "\u5F53\u524D\u5206\u652F\u6682\u65E0\u53EF\u63A8\u9001\u7684\u63D0\u4EA4",
    noRemote: "\u5F53\u524D\u4ED3\u5E93\u6CA1\u6709\u914D\u7F6E\u4EFB\u4F55\u8FDC\u7AEF\uFF0C\u65E0\u6CD5\u63A8\u9001",
    sessionModeUnsupported: "\u6982\u89C8\u9700\u8981\u540E\u53F0\u751F\u6210\uFF0C\u8BF7\u5728 Git \u8BBE\u7F6E\u4E2D\u9009\u62E9\u300C\u81EA\u52A8\u9009\u62E9\u300D\u6216\u6307\u5B9A\u540E\u53F0\u6A21\u578B",
    generating: (branch, n) => `${branch} \xB7 \u6B63\u5728\u4E3A ${n} \u4E2A\u6587\u4EF6\u751F\u6210\u63D0\u4EA4\u4FE1\u606F\u2026`,
    generatingAll: (branch, n) => `${branch} \xB7 \u6B63\u5728\u4E3A\u5168\u90E8 ${n} \u4E2A\u6587\u4EF6\u751F\u6210\u63D0\u4EA4\u4FE1\u606F\u2026`,
    generateFailed: "\u751F\u6210\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5",
    changedDuringRun: "\u4F1A\u8BDD\u6216\u6539\u52A8\u5DF2\u53D8\u5316\uFF0C\u5DF2\u53D6\u6D88\u63D0\u4EA4",
    committing: (branch, n) => `${branch} \xB7 \u6B63\u5728\u63D0\u4EA4 ${n} \u4E2A\u6587\u4EF6\u2026`,
    committingAll: (branch, n) => `${branch} \xB7 \u6B63\u5728\u63D0\u4EA4\u5168\u90E8 ${n} \u4E2A\u6587\u4EF6\u2026`,
    pushing: (branch, setUpstream) => setUpstream ? `${branch} \xB7 \u6B63\u5728\u63A8\u9001\u5E76\u5EFA\u7ACB\u4E0A\u6E38\u2026` : `${branch} \xB7 \u6B63\u5728\u63A8\u9001\u2026`
  };
}
async function scope(store, repo, conversationId, locale) {
  const msg = overviewText(locale);
  const status = await getRepoStatus(repo);
  if (status.hasConflicts) throw new Error(msg.conflicts);
  if (status.isDetached) throw new Error(msg.detached);
  const groups = await store.buildSessionGroups(repo, status.files, conversationId);
  const entries = groups.find((group) => group.isCurrent)?.files;
  if (!entries?.length) throw new Error(msg.noChanges);
  const selection = /* @__PURE__ */ new Map();
  const snapshot = store.getSnapshot(repo);
  const files = [];
  for (const file of entries) {
    const history = snapshot.files[file.path]?.lines;
    const shared = file.sharedWith.length > 0;
    if (history?.conflict) throw new Error(msg.overlap(file.path));
    if (shared && !history?.tags) throw new Error(msg.sharedNoHistory(file.path));
    if (file.origPath || file.staged && file.unstaged) {
      throw new Error(msg.renameOrPartial);
    }
    if (history?.tags && (shared || history.tags.some((tag) => tag !== "=" && tag.slice(1) !== conversationId))) {
      const part = await projectLines(repo, file.path, file.untracked, history, conversationId);
      if (!part.changed) continue;
      selection.set(file.path, part);
    }
    files.push(file.path);
  }
  if (!files.length) throw new Error(msg.noChanges);
  if (status.isInitialCommit && groups.some((group) => !group.isCurrent && group.files.some((file) => file.staged))) {
    throw new Error(msg.initialOtherStaged);
  }
  const head = status.isInitialCommit ? null : (await runGit(repo, ["rev-parse", "HEAD"])).stdout.trim();
  const stamps = entries.map((file) => {
    const { absPath } = assertPathInsideRepo(repo, file.path);
    const stat = fs9.lstatSync(absPath, { bigint: true, throwIfNoEntry: false });
    if (stat && !stat.isFile()) throw new Error(msg.specialFile);
    return [file.path, file.indexStatus, file.workTreeStatus, stat?.ctimeNs.toString(), stat?.size.toString()];
  });
  return {
    branch: status.branch,
    files,
    head,
    selection,
    staged: new Set(entries.filter((file) => file.staged).map((file) => file.path)),
    key: JSON.stringify([head, status.branch, stamps, files, [...selection]])
  };
}
async function commitConversation(store, conversationId, progress, stillCurrent) {
  const initialLocale = normalizeLocale(store.getPrefs().locale);
  const initialMsg = overviewText(initialLocale);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(conversationId)) throw new Error(initialMsg.invalidSession);
  const ctx = { conversationId, skipRemoteLookup: true };
  const repo = await resolveTargetRepo(store, void 0, ctx);
  if (!repo) throw new Error(initialMsg.noRepo);
  if (busy.has(repo)) throw new Error(initialMsg.repoBusy);
  busy.add(repo);
  let tempDir;
  try {
    const prefs = store.getPrefs();
    const locale = normalizeLocale(prefs.locale);
    const msg = overviewText(locale);
    const { files, branch, key, head, selection, staged } = await scope(store, repo, conversationId, locale);
    if (prefs.generationMode === "session") {
      throw new Error(msg.sessionModeUnsupported);
    }
    progress(msg.generating(branch, files.length));
    let prepared;
    if (selection.size) {
      tempDir = fs9.mkdtempSync(path8.join(os5.tmpdir(), "agy-git-index-"));
      prepared = await prepareSelection(repo, head, files, selection, path8.join(tempDir, "index"));
    }
    const requestId = randomUUID();
    const result = await handleToolCall(store, "app_generate_ai_draft", {
      repoPath: repo,
      sessionId: conversationId,
      files,
      requestId,
      generationMode: prefs.generationMode ?? "auto",
      openaiBaseUrl: prefs.openaiBaseUrl
    }, { ...ctx, selectedDiff: prepared?.diff });
    const draft = result.structuredContent?.draft;
    if (!result.structuredContent?.ok || !draft?.message.trim() || draft.requestId !== requestId) {
      throw new Error(result.content[0]?.text || msg.generateFailed);
    }
    if (await resolveTargetRepo(store, void 0, ctx) !== repo || (await scope(store, repo, conversationId, locale)).key !== key || !await stillCurrent()) {
      throw new Error(msg.changedDuringRun);
    }
    progress(msg.committing(branch, files.length));
    const rules = resolveCommitRules(repo, files, prefs);
    const trailer = prefs.includeSessionTrailer && rules.allowSessionTrailer ? conversationId : void 0;
    if (prepared) {
      await assertNoOperationInProgress(repo);
      const committed2 = await prepared.commit(store, draft.message, trailer, staged, conversationId);
      const after2 = await getRepoStatus(repo).catch(() => null);
      return { ...committed2, remainingFiles: after2?.files.length ?? 0 };
    }
    const committed = await commitFiles(repo, { files, message: draft.message, sessionTrailer: trailer });
    await store.withRepoLock(repo, () => {
      store.removeSessionFiles(repo, files);
      const snapshot = store.getSnapshot(repo);
      for (const file of files) delete snapshot.files[file];
      snapshot.head = committed.hash;
      store.saveSnapshot(repo, snapshot);
    });
    const after = await getRepoStatus(repo).catch(() => null);
    return { ...committed, remainingFiles: after?.files.length ?? 0 };
  } finally {
    busy.delete(repo);
    if (tempDir) fs9.rmSync(tempDir, { recursive: true, force: true });
  }
}
async function scopeAll(repo, locale) {
  const msg = overviewText(locale);
  const status = await getRepoStatus(repo);
  if (status.hasConflicts) throw new Error(msg.conflicts);
  if (status.isDetached) throw new Error(msg.detached);
  if (!status.files.length) throw new Error(msg.noAllChanges);
  const head = status.isInitialCommit ? null : (await runGit(repo, ["rev-parse", "HEAD"])).stdout.trim();
  const files = status.files.map((file) => file.path);
  const stamps = status.files.map((file) => {
    const { absPath } = assertPathInsideRepo(repo, file.path);
    const stat = fs9.lstatSync(absPath, { bigint: true, throwIfNoEntry: false });
    return [
      file.path,
      file.origPath ?? "",
      file.indexStatus,
      file.workTreeStatus,
      stat?.ctimeNs.toString(),
      stat?.size.toString()
    ];
  });
  return {
    branch: status.branch,
    files,
    head,
    key: JSON.stringify([head, status.branch, stamps])
  };
}
async function commitAllChanges(store, conversationId, progress, stillCurrent) {
  const initialLocale = normalizeLocale(store.getPrefs().locale);
  const initialMsg = overviewText(initialLocale);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(conversationId)) throw new Error(initialMsg.invalidSession);
  const ctx = { conversationId, skipRemoteLookup: true };
  const repo = await resolveTargetRepo(store, void 0, ctx);
  if (!repo) throw new Error(initialMsg.noRepo);
  if (busy.has(repo)) throw new Error(initialMsg.repoBusy);
  busy.add(repo);
  try {
    const prefs = store.getPrefs();
    const locale = normalizeLocale(prefs.locale);
    const msg = overviewText(locale);
    const { files, branch, key } = await scopeAll(repo, locale);
    await assertNoOperationInProgress(repo);
    if (prefs.generationMode === "session") {
      throw new Error(msg.sessionModeUnsupported);
    }
    progress(msg.generatingAll(branch, files.length));
    const requestId = randomUUID();
    const result = await handleToolCall(store, "app_generate_ai_draft", {
      repoPath: repo,
      files,
      requestId,
      generationMode: prefs.generationMode ?? "auto",
      openaiBaseUrl: prefs.openaiBaseUrl
    }, ctx);
    const draft = result.structuredContent?.draft;
    if (!result.structuredContent?.ok || !draft?.message.trim() || draft.requestId !== requestId) {
      throw new Error(result.content[0]?.text || msg.generateFailed);
    }
    if (await resolveTargetRepo(store, void 0, ctx) !== repo || (await scopeAll(repo, locale)).key !== key || !await stillCurrent()) {
      throw new Error(msg.changedDuringRun);
    }
    progress(msg.committingAll(branch, files.length));
    await assertNoOperationInProgress(repo);
    const rules = resolveCommitRules(repo, files, prefs);
    const trailer = prefs.includeSessionTrailer && rules.allowSessionTrailer ? conversationId : void 0;
    const committed = await commitFiles(repo, { stageAll: true, message: draft.message, sessionTrailer: trailer });
    const after = await getRepoStatus(repo).catch(() => null);
    await store.withRepoLock(repo, () => {
      if (after) {
        const dirtyPaths = new Set(after.files.map((file) => file.path));
        store.pruneCleanSessionFiles(repo, dirtyPaths);
        const snapshot = store.getSnapshot(repo);
        const nextFiles = /* @__PURE__ */ Object.create(null);
        for (const [relPath, info] of Object.entries(snapshot.files)) {
          if (dirtyPaths.has(relPath)) {
            nextFiles[relPath] = { status: info.status, mtimeMs: info.mtimeMs, size: info.size };
          }
        }
        snapshot.files = nextFiles;
        snapshot.head = committed.hash;
        store.saveSnapshot(repo, snapshot);
      } else {
        const committedPaths = Array.from(/* @__PURE__ */ new Set([...files, ...committed.committedFiles]));
        store.removeSessionFiles(repo, committedPaths);
        const snapshot = store.getSnapshot(repo);
        for (const file of committedPaths) delete snapshot.files[file];
        snapshot.head = committed.hash;
        store.saveSnapshot(repo, snapshot);
      }
    });
    return { ...committed, remainingFiles: after?.files.length ?? 0 };
  } finally {
    busy.delete(repo);
  }
}
async function pushConversation(store, conversationId, progress) {
  const initialLocale = normalizeLocale(store.getPrefs().locale);
  const initialMsg = overviewText(initialLocale);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(conversationId)) throw new Error(initialMsg.invalidSession);
  const ctx = { conversationId, skipRemoteLookup: true };
  const repo = await resolveTargetRepo(store, void 0, ctx);
  if (!repo) throw new Error(initialMsg.noRepo);
  if (busy.has(repo)) throw new Error(initialMsg.repoBusy);
  busy.add(repo);
  try {
    const locale = normalizeLocale(store.getPrefs().locale);
    const msg = overviewText(locale);
    const status = await getRepoStatus(repo);
    if (status.hasConflicts) throw new Error(msg.conflicts);
    if (status.isDetached) throw new Error(msg.detached);
    if (status.isInitialCommit) throw new Error(msg.noCommitsToPush);
    await assertNoOperationInProgress(repo);
    const setUpstream = !status.upstream;
    if (setUpstream) {
      const remote = await resolvePushRemote(repo, status.branch);
      if (!remote) throw new Error(msg.noRemote);
    }
    progress(msg.pushing(status.branch, setUpstream));
    const output = await pushRemote(repo, setUpstream);
    return {
      branch: status.branch,
      upstream: status.upstream,
      setUpstream,
      ahead: status.ahead,
      output,
      upToDate: /Everything up-to-date/i.test(output)
    };
  } finally {
    busy.delete(repo);
  }
}

// src/overview/repo-info.ts
import fs10 from "node:fs";
import os6 from "node:os";
import path9 from "node:path";
var VALID_ID = /^[a-zA-Z0-9_-]{1,128}$/;
var DETACHED_SHA = /^[0-9a-f]{40,64}$/i;
var HIT_TTL_MS = 3e3;
var MISS_TTL_MS = 1500;
function resolveGitDir(repoRoot) {
  const dotGit = path9.join(repoRoot, ".git");
  try {
    const stat = fs10.statSync(dotGit);
    if (stat.isDirectory()) return dotGit;
    if (!stat.isFile()) return null;
    const raw = fs10.readFileSync(dotGit, "utf8");
    const match = /^gitdir:\s*(.+)$/m.exec(raw);
    if (!match?.[1]) return null;
    const resolved = path9.resolve(repoRoot, match[1].trim());
    return fs10.existsSync(resolved) ? resolved : null;
  } catch {
    return null;
  }
}
function readHeadBranch(repoRoot) {
  const gitDir = resolveGitDir(repoRoot);
  if (!gitDir) return null;
  try {
    const head = fs10.readFileSync(path9.join(gitDir, "HEAD"), "utf8").trim();
    if (!head) return null;
    if (head.startsWith("ref:")) {
      const ref = head.slice(4).trim();
      if (ref.startsWith("refs/heads/")) return ref.slice("refs/heads/".length) || null;
      if (ref.startsWith("refs/tags/")) return ref.slice("refs/tags/".length) || null;
      return ref.replace(/^refs\//, "") || null;
    }
    if (DETACHED_SHA.test(head)) return `HEAD@${head.slice(0, 7)}`;
    return head;
  } catch {
    return null;
  }
}
async function readBranchFallback(repoRoot) {
  try {
    const { stdout } = await runGit(repoRoot, ["symbolic-ref", "--short", "-q", "HEAD"], { timeoutMs: 2e3 });
    const branch = stdout.trim();
    if (branch) return branch;
  } catch {
  }
  try {
    const { stdout } = await runGit(repoRoot, ["rev-parse", "--short", "HEAD"], { timeoutMs: 2e3 });
    const sha = stdout.trim();
    return sha ? `HEAD@${sha}` : null;
  } catch {
    return null;
  }
}
async function resolveProjectRepoByHints(hints) {
  const labels = new Set(
    hints.map((item) => item.trim()).filter((item) => item.length > 0 && item.length <= 80)
  );
  if (labels.size === 0) return null;
  const projectsDir = path9.join(os6.homedir(), ".gemini", "config", "projects");
  let files;
  try {
    files = fs10.readdirSync(projectsDir).filter((name) => name.endsWith(".json"));
  } catch {
    return null;
  }
  const candidateFolders = [];
  for (const file of files) {
    try {
      const parsed = JSON.parse(fs10.readFileSync(path9.join(projectsDir, file), "utf8"));
      if (parsed.sidecar) continue;
      const folders = [];
      for (const resource of parsed.projectResources?.resources ?? []) {
        const uri = resource.gitFolder?.folderUri ?? resource.localFolder?.folderUri;
        const folder = typeof uri === "string" ? decodeFileUri(uri) : null;
        if (folder) folders.push(folder);
      }
      if (folders.length === 0) continue;
      const projectName = parsed.name?.trim();
      const matched = projectName && labels.has(projectName) || folders.some((folder) => labels.has(path9.basename(folder)));
      if (matched) candidateFolders.push(...folders);
    } catch {
    }
  }
  const roots = /* @__PURE__ */ new Set();
  for (const folder of candidateFolders) {
    if (!fs10.existsSync(folder)) continue;
    const root = await findRepoRoot(folder);
    if (root) roots.add(root);
    if (roots.size > 1) return null;
  }
  return roots.size === 1 ? [...roots][0] : null;
}
async function resolveComposerRepoRoot(store, conversationId, projectHints = []) {
  const id = conversationId.trim();
  if (id && VALID_ID.test(id)) {
    const repo = await resolveTargetRepo(store, void 0, { conversationId: id });
    if (repo) return repo;
    const persisted = await conversationWorkspace(id);
    if (persisted) return null;
  }
  if (projectHints.length > 0) {
    return resolveProjectRepoByHints(projectHints);
  }
  return null;
}
function createComposerRepoTracker(store) {
  let cachedKey = "";
  let cachedRoot = null;
  let expiresAt = 0;
  return {
    async resolve(conversationId, projectHints = []) {
      const normalizedId = conversationId.trim();
      const normalizedHints = projectHints.map((item) => item.trim()).filter((item) => item.length > 0 && item.length <= 80).slice(0, 8);
      if (!normalizedId && normalizedHints.length === 0) {
        cachedKey = "";
        cachedRoot = null;
        expiresAt = 0;
        return null;
      }
      const key = `${normalizedId}\0${normalizedHints.join("\0")}`;
      const now = Date.now();
      let repoRoot = cachedRoot;
      let refreshed = false;
      if (key !== cachedKey || now >= expiresAt || repoRoot && !fs10.existsSync(repoRoot)) {
        repoRoot = await resolveComposerRepoRoot(store, normalizedId, normalizedHints);
        cachedKey = key;
        cachedRoot = repoRoot;
        expiresAt = now + (repoRoot ? HIT_TTL_MS : MISS_TTL_MS);
        refreshed = true;
      }
      if (!repoRoot) return null;
      let branch = readHeadBranch(repoRoot);
      if (!branch && !refreshed) {
        repoRoot = await resolveComposerRepoRoot(store, normalizedId, normalizedHints);
        cachedRoot = repoRoot;
        expiresAt = Date.now() + (repoRoot ? HIT_TTL_MS : MISS_TTL_MS);
        if (!repoRoot) return null;
        branch = readHeadBranch(repoRoot);
      }
      if (!branch) {
        branch = await readBranchFallback(repoRoot);
      }
      if (!branch) return null;
      return {
        repoName: path9.basename(repoRoot),
        branch,
        repoRoot
      };
    }
  };
}

// src/shared/store.ts
import crypto2 from "node:crypto";
import fs11 from "node:fs";
import os7 from "node:os";
import path10 from "node:path";
var MAX_RECENT_REPOS = 12;
var REPO_LOCK_TIMEOUT_MS = 4e3;
var REPO_LOCK_STALE_MS = 1e4;
var inProcessRepoLocks = /* @__PURE__ */ new Map();
function normalizeRelPath(relPath) {
  return relPath.replace(/\\/g, "/").replace(/^\.\//, "");
}
function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function resolveDataDir(explicitDataDir) {
  if (explicitDataDir && explicitDataDir.trim()) {
    return path10.resolve(explicitDataDir.trim());
  }
  if (process.env.AGY_GIT_DATA_DIR && process.env.AGY_GIT_DATA_DIR.trim()) {
    return path10.resolve(process.env.AGY_GIT_DATA_DIR.trim());
  }
  if (process.env.PLUGIN_DATA && process.env.PLUGIN_DATA.trim()) {
    return path10.resolve(process.env.PLUGIN_DATA.trim());
  }
  return path10.join(os7.homedir(), ".gemini", "config", "plugins", "agy-git", ".data");
}
function repoHash(repoRoot) {
  return crypto2.createHash("sha1").update(path10.resolve(repoRoot)).digest("hex").slice(0, 16);
}
function readJsonSafe(filePath, fallback) {
  try {
    if (!fs11.existsSync(filePath)) return fallback;
    const raw = fs11.readFileSync(filePath, "utf8");
    if (!raw.trim()) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function writeJsonAtomic(filePath, data, mode) {
  const dir = path10.dirname(filePath);
  fs11.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  fs11.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { mode, flag: "wx" });
  fs11.renameSync(tmpPath, filePath);
}
var PluginStore = class {
  dataDir;
  constructor(dataDir) {
    this.dataDir = resolveDataDir(dataDir);
  }
  runtimePath() {
    return path10.join(this.dataDir, "runtime.json");
  }
  prefsPath() {
    return path10.join(this.dataDir, "state.json");
  }
  updatePath() {
    return path10.join(this.dataDir, "update.json");
  }
  repoDir(repoRoot) {
    return path10.join(this.dataDir, "repos", repoHash(repoRoot));
  }
  sessionsPath(repoRoot) {
    return path10.join(this.repoDir(repoRoot), "sessions.json");
  }
  snapshotPath(repoRoot) {
    return path10.join(this.repoDir(repoRoot), "snapshot.json");
  }
  draftPath(repoRoot) {
    return path10.join(this.repoDir(repoRoot), "draft.json");
  }
  lockPath(repoRoot) {
    return path10.join(this.repoDir(repoRoot), ".lock");
  }
  /**
   * Serialize read-modify-write operations on a repository's session/snapshot
   * files both within the current process and across concurrent hook processes.
   * Fails open after timeout so a crashed process never blocks the agent loop.
   */
  async withRepoLock(repoRoot, fn) {
    const lockFile = this.lockPath(repoRoot);
    const prev = inProcessRepoLocks.get(lockFile) ?? Promise.resolve();
    let releaseInProcess;
    const current = new Promise((resolve) => {
      releaseInProcess = resolve;
    });
    const tail = prev.then(() => current);
    inProcessRepoLocks.set(lockFile, tail);
    await prev;
    let acquired = false;
    let fd = null;
    try {
      fs11.mkdirSync(path10.dirname(lockFile), { recursive: true });
      const deadline = Date.now() + REPO_LOCK_TIMEOUT_MS;
      while (Date.now() < deadline) {
        try {
          fd = fs11.openSync(lockFile, "wx", 384);
          fs11.writeFileSync(fd, `${process.pid}:${Date.now()}
`);
          acquired = true;
          break;
        } catch (err) {
          const code = err?.code;
          if (code !== "EEXIST") break;
          try {
            const stat = fs11.statSync(lockFile);
            if (Date.now() - stat.mtimeMs > REPO_LOCK_STALE_MS) {
              fs11.rmSync(lockFile, { force: true });
              continue;
            }
          } catch {
            continue;
          }
          await sleepMs(12 + Math.floor(Math.random() * 18));
        }
      }
      return await fn();
    } finally {
      if (fd !== null) {
        try {
          fs11.closeSync(fd);
        } catch {
        }
      }
      if (acquired) {
        try {
          fs11.rmSync(lockFile, { force: true });
        } catch {
        }
      }
      releaseInProcess();
      if (inProcessRepoLocks.get(lockFile) === tail) {
        inProcessRepoLocks.delete(lockFile);
      }
    }
  }
  getRuntime() {
    return readJsonSafe(this.runtimePath(), {
      recentRepos: [],
      updatedAt: (/* @__PURE__ */ new Date(0)).toISOString()
    });
  }
  updateRuntime(patch) {
    const current = this.getRuntime();
    const recentRepos = [...current.recentRepos ?? []];
    const projectRepoMap = { ...current.projectRepoMap ?? {} };
    const conversationRepoMap = { ...current.conversationRepoMap ?? {} };
    let resolvedRepo;
    const observedNothing = patch.activeRepoRoot === null;
    if (typeof patch.activeRepoRoot === "string" && patch.activeRepoRoot) {
      resolvedRepo = path10.resolve(patch.activeRepoRoot);
      const filtered = recentRepos.filter((r) => r !== resolvedRepo);
      filtered.unshift(resolvedRepo);
      current.recentRepos = filtered.slice(0, MAX_RECENT_REPOS);
      current.activeRepoRoot = resolvedRepo;
    } else if (observedNothing) {
      delete current.activeRepoRoot;
    }
    if (resolvedRepo || observedNothing) {
      const convForRepo = patch.activeRepoConvId ?? patch.conversationIdForRepo;
      if (convForRepo) current.activeRepoConvId = convForRepo;
      else delete current.activeRepoConvId;
    }
    if (typeof patch.activeWorkspacePath === "string" && patch.activeWorkspacePath) {
      current.activeWorkspacePath = path10.resolve(patch.activeWorkspacePath);
    } else if (patch.activeWorkspacePath === null) {
      delete current.activeWorkspacePath;
    }
    if (resolvedRepo || observedNothing) {
      current.activeRepoSeenAt = patch.activeRepoSeenAt ?? (/* @__PURE__ */ new Date()).toISOString();
    }
    if (patch.activeConversationId) {
      current.activeConversationId = patch.activeConversationId;
    }
    if (patch.projectId && patch.projectId !== "outside-of-project") {
      current.activeProjectId = patch.projectId;
      if (resolvedRepo) {
        projectRepoMap[patch.projectId] = resolvedRepo;
      }
    }
    const convKey = patch.conversationIdForRepo || patch.activeConversationId;
    if (convKey && resolvedRepo) {
      conversationRepoMap[convKey] = resolvedRepo;
    } else if (convKey && observedNothing) {
      delete conversationRepoMap[convKey];
    }
    const trimMap = (m) => {
      const entries = Object.entries(m);
      if (entries.length <= 60) return m;
      return Object.fromEntries(entries.slice(entries.length - 60));
    };
    current.projectRepoMap = trimMap(projectRepoMap);
    current.conversationRepoMap = trimMap(conversationRepoMap);
    current.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    writeJsonAtomic(this.runtimePath(), current);
    return current;
  }
  readSettings() {
    return readJsonSafe(this.prefsPath(), {
      includeSessionTrailer: true
    });
  }
  getPrefs() {
    const { openaiApiKey, ...prefs } = this.readSettings();
    return { ...prefs, hasOpenaiKey: Boolean(openaiApiKey) };
  }
  getOpenaiKey(baseUrl) {
    const saved = this.readSettings();
    return saved.openaiBaseUrl === baseUrl ? saved.openaiApiKey : void 0;
  }
  updatePrefs(patch, apiKey) {
    const saved = this.readSettings();
    const next = { ...saved, ...patch };
    delete next.hasOpenaiKey;
    if (apiKey !== void 0 || next.openaiBaseUrl !== saved.openaiBaseUrl) {
      next.openaiApiKey = apiKey?.trim() || void 0;
    }
    writeJsonAtomic(this.prefsPath(), next, 384);
    return this.getPrefs();
  }
  getUpdateInfo() {
    return readJsonSafe(this.updatePath(), null);
  }
  saveUpdateInfo(info) {
    writeJsonAtomic(this.updatePath(), info);
  }
  getSessions(repoRoot) {
    return readJsonSafe(this.sessionsPath(repoRoot), {});
  }
  upsertSessionMeta(repoRoot, conversationId, meta) {
    const all = this.getSessions(repoRoot);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const existing = all[conversationId] ?? {
      conversationId,
      createdAt: now,
      updatedAt: now,
      files: {}
    };
    if (meta.title) existing.title = meta.title;
    if (meta.transcriptPath) existing.transcriptPath = meta.transcriptPath;
    if (meta.firstUserInput && !existing.firstUserInput) {
      existing.firstUserInput = meta.firstUserInput;
    }
    if (meta.lastUserInput) {
      if (!existing.firstUserInput) existing.firstUserInput = meta.lastUserInput;
      existing.lastUserInput = meta.lastUserInput;
    }
    existing.updatedAt = now;
    all[conversationId] = existing;
    writeJsonAtomic(this.sessionsPath(repoRoot), all);
    return existing;
  }
  recordSessionFiles(repoRoot, conversationId, relFiles, meta = {}) {
    const all = this.getSessions(repoRoot);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const record = all[conversationId] ?? {
      conversationId,
      createdAt: now,
      updatedAt: now,
      files: {}
    };
    if (meta.title) record.title = meta.title;
    if (meta.transcriptPath) record.transcriptPath = meta.transcriptPath;
    if (meta.lastUserInput) {
      if (!record.firstUserInput) record.firstUserInput = meta.lastUserInput;
      record.lastUserInput = meta.lastUserInput;
    }
    for (const relPath of relFiles) {
      const normalized = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
      if (!normalized) continue;
      const prev = record.files[normalized];
      const tools = new Set(prev?.tools ?? []);
      if (meta.toolName) tools.add(meta.toolName);
      record.files[normalized] = {
        firstTouchedAt: prev?.firstTouchedAt ?? now,
        lastTouchedAt: now,
        touchCount: (prev?.touchCount ?? 0) + 1,
        tools: Array.from(tools)
      };
    }
    record.updatedAt = now;
    all[conversationId] = record;
    writeJsonAtomic(this.sessionsPath(repoRoot), all);
    return record;
  }
  reassignFilesToSession(repoRoot, relFiles, targetSessionId) {
    const all = this.getSessions(repoRoot);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const normalizedSet = new Set(relFiles.map((f) => f.replace(/\\/g, "/").replace(/^\.\//, "")));
    for (const session of Object.values(all)) {
      for (const file of normalizedSet) {
        if (targetSessionId === null || session.conversationId !== targetSessionId) {
          delete session.files[file];
        }
      }
    }
    if (targetSessionId) {
      const target = all[targetSessionId] ?? {
        conversationId: targetSessionId,
        createdAt: now,
        updatedAt: now,
        files: {}
      };
      for (const file of normalizedSet) {
        const prev = target.files[file];
        const tools = new Set(prev?.tools ?? []);
        tools.add("manual");
        target.files[file] = {
          firstTouchedAt: prev?.firstTouchedAt ?? now,
          lastTouchedAt: now,
          touchCount: (prev?.touchCount ?? 0) + 1,
          tools: Array.from(tools)
        };
      }
      target.updatedAt = now;
      all[targetSessionId] = target;
    }
    writeJsonAtomic(this.sessionsPath(repoRoot), all);
  }
  /**
   * Remove tracked file ownership after files are committed or discarded.
   * When `conversationId` is given, only that session's claim is removed
   * (preserving other sessions' uncommitted line edits in a shared file).
   */
  removeSessionFiles(repoRoot, relFiles, conversationId) {
    if (relFiles.length === 0) return false;
    const all = this.getSessions(repoRoot);
    const targets = new Set(relFiles.map(normalizeRelPath).filter(Boolean));
    if (targets.size === 0) return false;
    let changed = false;
    for (const [convId, session] of Object.entries(all)) {
      if (conversationId && convId !== conversationId) continue;
      for (const file of targets) {
        if (Object.prototype.hasOwnProperty.call(session.files, file)) {
          delete session.files[file];
          changed = true;
        }
      }
    }
    if (changed) {
      writeJsonAtomic(this.sessionsPath(repoRoot), all);
    }
    return changed;
  }
  /**
   * Remove stale file ownership for paths that are currently clean in `git status`.
   * Prevents already-committed files from falsely appearing as shared when a
   * later session edits or deletes them.
   */
  pruneCleanSessionFiles(repoRoot, dirtyPaths) {
    const all = this.getSessions(repoRoot);
    let changed = false;
    for (const session of Object.values(all)) {
      for (const file of Object.keys(session.files)) {
        if (!dirtyPaths.has(file)) {
          delete session.files[file];
          changed = true;
        }
      }
    }
    if (changed) {
      writeJsonAtomic(this.sessionsPath(repoRoot), all);
    }
    return changed;
  }
  getSnapshot(repoRoot) {
    return readJsonSafe(this.snapshotPath(repoRoot), {
      updatedAt: (/* @__PURE__ */ new Date(0)).toISOString(),
      files: {}
    });
  }
  saveSnapshot(repoRoot, snapshot) {
    writeJsonAtomic(this.snapshotPath(repoRoot), snapshot, 384);
  }
  // Conversation and panel tools can run in different server processes.
  // Keep pending replies separate from the user's saved draft. Only the
  // requesting panel may promote a reply after checking its job and scope.
  replyPath(repoRoot, requestId) {
    const id = crypto2.createHash("sha256").update(requestId).digest("hex");
    return path10.join(this.repoDir(repoRoot), "draft-replies", id + ".json");
  }
  saveDraftReply(repoRoot, draft) {
    if (!draft.requestId) throw new Error("\u7F3A\u5C11\u8BF7\u6C42\u7F16\u53F7");
    const file = this.replyPath(repoRoot, draft.requestId);
    const dir = path10.dirname(file);
    writeJsonAtomic(file, draft);
    for (const name of fs11.readdirSync(dir)) {
      if (!name.endsWith(".json")) continue;
      const candidate = path10.join(dir, name);
      const stat = fs11.statSync(candidate, { throwIfNoEntry: false });
      if (stat && Date.now() - stat.mtimeMs > 3e5) fs11.rmSync(candidate, { force: true });
    }
  }
  getDraftReply(repoRoot, requestId) {
    const file = this.replyPath(repoRoot, requestId);
    const reply = readJsonSafe(file, null);
    return reply?.requestId === requestId ? reply : null;
  }
  getDraft(repoRoot) {
    return readJsonSafe(this.draftPath(repoRoot), null);
  }
  saveDraft(repoRoot, draft) {
    if (!draft) {
      const p = this.draftPath(repoRoot);
      if (fs11.existsSync(p)) fs11.rmSync(p, { force: true });
      return;
    }
    writeJsonAtomic(this.draftPath(repoRoot), draft);
  }
  /**
   * Cross-reference live git status files with tracked session records.
   * Clean files are omitted from display groups; shared files are marked with `sharedWith`.
   */
  async buildSessionGroups(repoRoot, liveFiles, activeConversationId, resolveTitle) {
    const sessions = this.getSessions(repoRoot);
    const liveByPath = new Map(liveFiles.map((f) => [f.path, f]));
    const fileToSessions = /* @__PURE__ */ new Map();
    for (const [convId, record] of Object.entries(sessions)) {
      for (const filePath of Object.keys(record.files)) {
        if (!liveByPath.has(filePath)) continue;
        const list = fileToSessions.get(filePath) ?? [];
        list.push(convId);
        fileToSessions.set(filePath, list);
      }
    }
    const groups = [];
    const assignedPaths = /* @__PURE__ */ new Set();
    for (const [convId, record] of Object.entries(sessions)) {
      const matchingEntries = [];
      for (const [filePath, touch] of Object.entries(record.files)) {
        const live = liveByPath.get(filePath);
        if (!live) continue;
        assignedPaths.add(filePath);
        const owners = fileToSessions.get(filePath) ?? [];
        matchingEntries.push({
          ...live,
          sharedWith: owners.filter((id) => id !== convId),
          tools: touch.tools,
          lastTouchedAt: touch.lastTouchedAt
        });
      }
      if (matchingEntries.length === 0) continue;
      matchingEntries.sort((a, b) => a.path.localeCompare(b.path));
      let resolvedTitle = record.title;
      if (!resolvedTitle && resolveTitle) {
        try {
          resolvedTitle = await resolveTitle(convId, record);
          if (resolvedTitle) {
            record.title = resolvedTitle;
            sessions[convId] = record;
            writeJsonAtomic(this.sessionsPath(repoRoot), sessions);
          }
        } catch {
        }
      }
      const fallbackTitle = resolvedTitle || record.firstUserInput?.slice(0, 48) || record.lastUserInput?.slice(0, 48) || `\u4F1A\u8BDD ${convId.slice(0, 8)}`;
      groups.push({
        conversationId: convId,
        title: fallbackTitle,
        subtitle: record.lastUserInput && record.lastUserInput !== fallbackTitle ? record.lastUserInput : void 0,
        isCurrent: Boolean(activeConversationId && convId === activeConversationId),
        isUnassigned: false,
        updatedAt: record.updatedAt,
        files: matchingEntries
      });
    }
    groups.sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
    const unassignedFiles = liveFiles.filter((f) => !assignedPaths.has(f.path)).map((f) => ({
      ...f,
      sharedWith: [],
      tools: []
    })).sort((a, b) => a.path.localeCompare(b.path));
    if (unassignedFiles.length > 0) {
      groups.push({
        conversationId: "unassigned",
        title: "\u672A\u5F52\u5C5E / \u624B\u52A8\u6539\u52A8",
        subtitle: "\u7531\u7F16\u8F91\u5668\u624B\u52A8\u4FEE\u6539\u6216\u63D2\u4EF6\u542F\u7528\u524D\u4EA7\u751F\u7684\u53D8\u66F4",
        isCurrent: false,
        isUnassigned: true,
        updatedAt: (/* @__PURE__ */ new Date(0)).toISOString(),
        files: unassignedFiles
      });
    }
    return groups;
  }
};

// src/overview/desktop.ts
function isConversationWindow(target) {
  if (target.type !== "page" || !/(?:^| )Antigravity$/.test(target.title) || !/^[a-f0-9]+$/i.test(target.id)) {
    return false;
  }
  try {
    const url = new URL(target.url);
    const localHost = url.hostname === "127.0.0.1" || url.hostname === "localhost" || url.hostname === "[::1]";
    if (url.protocol !== "http:" && url.protocol !== "https:" || !localHost || !url.port) return false;
    return url.pathname === "/" || /^\/c\/[a-zA-Z0-9_-]+(?:\/|$)/.test(url.pathname);
  } catch {
    return false;
  }
}
async function attach(socket, store) {
  let seq = 0;
  const pending = /* @__PURE__ */ new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(String(event.data));
    pending.get(message.id)?.(message);
  };
  function call(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++seq;
      const timer = setTimeout(() => reject(new Error("\u684C\u9762\u7A97\u53E3\u54CD\u5E94\u8D85\u65F6")), 5e3);
      pending.set(id, (message) => {
        clearTimeout(timer);
        pending.delete(id);
        if (message.error) reject(new Error(method + " \u5931\u8D25"));
        else resolve(message.result);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  const { frameTree } = await call("Page.getFrameTree");
  const { executionContextId } = await call("Page.createIsolatedWorld", {
    frameId: frameTree.frame.id,
    worldName: "agy-git-overview"
  });
  async function evaluate(expression) {
    const reply = await call("Runtime.evaluate", {
      expression,
      contextId: executionContextId,
      returnByValue: true
    });
    if (reply.exceptionDetails) throw new Error("\u6982\u89C8\u6309\u94AE\u52A0\u8F7D\u5931\u8D25");
    return reply.result.value;
  }
  await evaluate(`globalThis.agyGit = (${installButton.toString()})(); void 0`);
  const repoTracker = createComposerRepoTracker(store);
  let lastConvId = "";
  let lastHints = [];
  let lastHintsKey = "";
  let feedback;
  let hideAt = 0;
  async function run(id, action = "commit") {
    const locale = normalizeLocale(store.getPrefs().locale);
    const progress = (text) => {
      feedback = { id, action, state: "busy", text };
    };
    if (action === "push") {
      progress(locale === "en" ? "Pushing\u2026" : "\u6B63\u5728\u63A8\u9001\u2026");
      try {
        const result = await pushConversation(store, id, progress);
        const text = result.upToDate ? locale === "en" ? `${result.branch} is already up to date` : `${result.branch} \u5DF2\u662F\u6700\u65B0\uFF0C\u65E0\u9700\u63A8\u9001` : result.ahead > 0 ? locale === "en" ? `Pushed ${result.branch} (${result.ahead} ${result.ahead === 1 ? "commit" : "commits"})` : `\u5DF2\u63A8\u9001 ${result.branch}\uFF08${result.ahead} \u4E2A\u63D0\u4EA4\uFF09` : result.setUpstream ? locale === "en" ? `Pushed ${result.branch} and set upstream` : `\u5DF2\u63A8\u9001 ${result.branch} \u5E76\u5EFA\u7ACB\u4E0A\u6E38` : locale === "en" ? `Pushed ${result.branch}` : `\u5DF2\u63A8\u9001 ${result.branch}`;
        feedback = { id, action, state: "success", text };
      } catch (error) {
        const text = error instanceof Error ? error.message : locale === "en" ? "Push failed" : "\u63A8\u9001\u5931\u8D25";
        feedback = { id, action, state: "error", text: text.slice(0, 240) };
      }
      hideAt = Date.now() + 15e3;
      return;
    }
    progress(locale === "en" ? "Checking changes\u2026" : "\u6B63\u5728\u68C0\u67E5\u6539\u52A8\u2026");
    try {
      const stillCurrent = async () => await evaluate("agyGit.pending()") === id;
      const result = action === "commitAll" ? await commitAllChanges(store, id, progress, stillCurrent) : await commitConversation(store, id, progress, stillCurrent);
      const count = result.committedFiles.length;
      const remaining = result.remainingFiles ?? 0;
      const summary = action === "commitAll" ? locale === "en" ? remaining > 0 ? `Committed all ${result.shortHash} (${count} ${count === 1 ? "file" : "files"}, ${remaining} remaining) \xB7 ${result.subject}` : `Committed all ${result.shortHash} (${count} ${count === 1 ? "file" : "files"}) \xB7 ${result.subject}` : remaining > 0 ? `\u5DF2\u63D0\u4EA4\u5168\u90E8\u4FEE\u6539 ${result.shortHash}\uFF08${count} \u4E2A\u6587\u4EF6\uFF0C\u53E6\u6709 ${remaining} \u4E2A\u5269\u4F59\u6539\u52A8\uFF09\xB7 ${result.subject}` : `\u5DF2\u63D0\u4EA4\u5168\u90E8\u4FEE\u6539 ${result.shortHash}\uFF08${count} \u4E2A\u6587\u4EF6\uFF09\xB7 ${result.subject}` : locale === "en" ? remaining > 0 ? `Committed ${result.shortHash} (${count} ${count === 1 ? "file" : "files"}, ${remaining} other uncommitted) \xB7 ${result.subject}` : `Committed ${result.shortHash} (${count} ${count === 1 ? "file" : "files"}) \xB7 ${result.subject}` : remaining > 0 ? `\u5DF2\u63D0\u4EA4 ${result.shortHash}\uFF08${count} \u4E2A\u6587\u4EF6\uFF0C\u53E6\u6709 ${remaining} \u4E2A\u672A\u5F52\u5C5E\u6216\u5176\u4ED6\u4F1A\u8BDD\u6539\u52A8\uFF09\xB7 ${result.subject}` : `\u5DF2\u63D0\u4EA4 ${result.shortHash}\uFF08${count} \u4E2A\u6587\u4EF6\uFF09\xB7 ${result.subject}`;
      feedback = {
        id,
        action,
        state: "success",
        text: summary
      };
    } catch (error) {
      const text = error instanceof Error ? error.message : locale === "en" ? "Commit failed" : "\u63D0\u4EA4\u5931\u8D25";
      feedback = { id, action, state: "error", text: text.slice(0, 240) };
    }
    hideAt = Date.now() + 15e3;
  }
  const parseAction = (action) => action === "push" ? "push" : action === "commitAll" ? "commitAll" : "commit";
  while (socket.readyState === WebSocket.OPEN) {
    if (feedback?.state !== "busy" && Date.now() > hideAt) feedback = void 0;
    const locale = normalizeLocale(store.getPrefs().locale);
    let repo = await repoTracker.resolve(lastConvId, lastHints).catch(() => null);
    let state = await evaluate(
      `agyGit.tick(${JSON.stringify(feedback)}, ${JSON.stringify(locale)}, ${JSON.stringify(repo)})`
    );
    let intent = state?.intent || "";
    let intentAction = parseAction(state?.action);
    const nextConvId = state?.conversationId || "";
    const nextHints = Array.isArray(state?.projectHints) ? state.projectHints : [];
    const nextHintsKey = nextHints.join("\0");
    if (nextConvId !== lastConvId || nextHintsKey !== lastHintsKey) {
      lastConvId = nextConvId;
      lastHints = nextHints;
      lastHintsKey = nextHintsKey;
      const nextRepo = await repoTracker.resolve(lastConvId, lastHints).catch(() => null);
      if (nextRepo?.repoRoot !== repo?.repoRoot || nextRepo?.repoName !== repo?.repoName || nextRepo?.branch !== repo?.branch) {
        repo = nextRepo;
        state = await evaluate(
          `agyGit.tick(${JSON.stringify(feedback)}, ${JSON.stringify(locale)}, ${JSON.stringify(repo)})`
        );
        if (!intent && state?.intent) {
          intent = state.intent;
          intentAction = parseAction(state.action);
        }
      }
    }
    if (intent && feedback?.state !== "busy") void run(intent, intentAction);
    await delay(600);
  }
}
async function startDesktop() {
  const home = os8.homedir();
  const base = process.platform === "darwin" ? path11.join(home, "Library", "Application Support") : process.platform === "win32" ? process.env.APPDATA : process.env.XDG_CONFIG_HOME || path11.join(home, ".config");
  const userData = process.env.ANTIGRAVITY_USER_DATA_DIR || path11.join(base || home, "Antigravity");
  const appData = process.env.ANTIGRAVITY_APP_DATA_DIR ||= path11.join(home, ".gemini", "antigravity");
  const store = new PluginStore(process.env.AGY_GIT_DATA_DIR || process.env.PLUGIN_DATA || path11.join(appData, "plugin_data", "agy-git"));
  const connected = /* @__PURE__ */ new Set();
  for (; ; ) {
    try {
      const port = Number((await fs12.readFile(path11.join(userData, "DevToolsActivePort"), "utf8")).split("\n")[0]);
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("\u65E0\u6548\u7AEF\u53E3");
      const host = "127.0.0.1:" + port;
      const response = await fetch("http://" + host + "/json/list", { redirect: "error", signal: AbortSignal.timeout(3e3) });
      const targets = await response.json();
      for (const target of targets.filter(isConversationWindow)) {
        if (connected.has(target.id)) continue;
        const socket = new WebSocket("ws://" + host + "/devtools/page/" + target.id);
        connected.add(target.id);
        socket.onclose = () => connected.delete(target.id);
        socket.onopen = () => {
          void attach(socket, store).catch((error) => {
            console.warn("[agy-git] \u6982\u89C8\u65AD\u5F00", error.message);
            socket.close();
          });
        };
      }
    } catch {
    }
    await delay(5e3);
  }
}

// src/overview/index.ts
process.env.GIT_LITERAL_PATHSPECS = "1";
if (typeof WebSocket !== "undefined") void startDesktop();
else console.warn("[agy-git] \u684C\u9762\u6982\u89C8\u6309\u94AE\u9700\u8981 Node.js 22 \u6216\u66F4\u9AD8\u7248\u672C");
