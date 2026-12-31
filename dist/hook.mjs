// src/hook/index.ts
import fs5 from "node:fs";
import path4 from "node:path";

// src/server/workspace.ts
import { execFile } from "node:child_process";
import fs from "node:fs";
import { promisify } from "node:util";
import path from "node:path";
async function resolveRootConversationId(conversationId, appDataDir) {
  const id = conversationId.trim();
  const dir = (appDataDir ?? process.env.ANTIGRAVITY_APP_DATA_DIR)?.trim();
  if (!id || !dir || !path.isAbsolute(dir) || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    return id;
  }
  const file = path.join(dir, "conversation_summaries.db");
  if (!fs.existsSync(file)) return id;
  const sql = "SELECT parent_conversation_id FROM conversation_summaries WHERE conversation_id = ";
  const seen = /* @__PURE__ */ new Set([id]);
  let current = id;
  try {
    const sqlite = await import("node:sqlite").catch(() => null);
    if (sqlite) {
      const db = new sqlite.DatabaseSync(file, { readOnly: true });
      try {
        const stmt = db.prepare(sql + "?");
        for (let depth = 0; depth < 8; depth += 1) {
          const row = stmt.get(current);
          const parent = typeof row?.parent_conversation_id === "string" ? row.parent_conversation_id.trim() : "";
          if (!parent || !/^[a-zA-Z0-9_-]{1,128}$/.test(parent) || seen.has(parent)) break;
          seen.add(parent);
          current = parent;
        }
      } finally {
        db.close();
      }
      return current;
    }
    for (let depth = 0; depth < 8; depth += 1) {
      const { stdout } = await promisify(execFile)("sqlite3", [
        "-init",
        "/dev/null",
        "-readonly",
        "-json",
        file,
        sql + "'" + current + "'"
      ], { timeout: 500, maxBuffer: 64 * 1024 });
      const rows = JSON.parse(stdout || "[]");
      const parent = typeof rows[0]?.parent_conversation_id === "string" ? rows[0].parent_conversation_id.trim() : "";
      if (!parent || !/^[a-zA-Z0-9_-]{1,128}$/.test(parent) || seen.has(parent)) break;
      seen.add(parent);
      current = parent;
    }
    return current;
  } catch {
    return id;
  }
}

// src/shared/git.ts
import { spawn } from "node:child_process";
import fs2 from "node:fs";
import path2 from "node:path";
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
    if (fs2.existsSync(current)) {
      const realCurrent = fs2.realpathSync(current);
      return tail.length > 0 ? path2.join(realCurrent, ...tail.reverse()) : realCurrent;
    }
    const parent = path2.dirname(current);
    if (parent === current) return null;
    tail.push(path2.basename(current));
    current = parent;
  }
}
function assertPathInsideRepo(repoRoot, targetPath) {
  const realRoot = fs2.realpathSync(repoRoot);
  let candidate = path2.isAbsolute(targetPath) ? path2.resolve(targetPath) : path2.resolve(realRoot, targetPath);
  let normalizedRel = path2.relative(realRoot, candidate);
  if (!normalizedRel || normalizedRel === "." || normalizedRel.startsWith("..") || path2.isAbsolute(normalizedRel)) {
    const resolvedCandidate = resolveExistingRealpath(candidate);
    if (resolvedCandidate) {
      const resolvedRel = path2.relative(realRoot, resolvedCandidate);
      if (resolvedRel && resolvedRel !== "." && !resolvedRel.startsWith("..") && !path2.isAbsolute(resolvedRel)) {
        candidate = resolvedCandidate;
        normalizedRel = resolvedRel;
      }
    }
  }
  if (!normalizedRel || normalizedRel === "." || normalizedRel.startsWith("..") || path2.isAbsolute(normalizedRel)) {
    throw new Error(`\u8DEF\u5F84\u8D8A\u754C\uFF1A${targetPath} \u4E0D\u5728\u4ED3\u5E93 ${repoRoot} \u5185`);
  }
  const parts = toPosixRelPath(normalizedRel).split("/");
  if (parts[0] === ".git") {
    throw new Error(`\u4E0D\u5141\u8BB8\u76F4\u63A5\u64CD\u4F5C .git \u5185\u90E8\u8DEF\u5F84\uFF1A${targetPath}`);
  }
  if (fs2.existsSync(candidate)) {
    const realCandidate = fs2.realpathSync(candidate);
    const realRel = path2.relative(realRoot, realCandidate);
    if (realRel.startsWith("..") || path2.isAbsolute(realRel)) {
      throw new Error(`\u7B26\u53F7\u94FE\u63A5\u8D8A\u754C\uFF1A${targetPath} \u6307\u5411\u4ED3\u5E93\u5916\u90E8`);
    }
  } else {
    const parent = path2.dirname(candidate);
    if (fs2.existsSync(parent)) {
      const realParent = fs2.realpathSync(parent);
      const parentRel = path2.relative(realRoot, realParent);
      if (parentRel.startsWith("..") || path2.isAbsolute(parentRel)) {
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
  let dir = path2.resolve(inputPath.trim());
  try {
    if (fs2.existsSync(dir) && fs2.statSync(dir).isFile()) {
      dir = path2.dirname(dir);
    }
  } catch {
    return null;
  }
  while (!fs2.existsSync(dir)) {
    const parent = path2.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  try {
    const { stdout } = await runGit(dir, ["rev-parse", "--show-toplevel"]);
    const root = stdout.trim();
    return root ? fs2.realpathSync(root) : null;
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
    repoName: path2.basename(repoRoot),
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
var UNTRACKED_STATS_MAX_BYTES = 2 * 1024 * 1024;

// src/shared/line-history.ts
import { createHash } from "node:crypto";
import fs3 from "node:fs";

// node_modules/diff/libesm/diff/base.js
var Diff = class {
  diff(oldStr, newStr, options = {}) {
    let callback;
    if (typeof options === "function") {
      callback = options;
      options = {};
    } else if ("callback" in options) {
      callback = options.callback;
    }
    const oldString = this.castInput(oldStr, options);
    const newString = this.castInput(newStr, options);
    const oldTokens = this.removeEmpty(this.tokenize(oldString, options));
    const newTokens = this.removeEmpty(this.tokenize(newString, options));
    return this.diffWithOptionsObj(oldTokens, newTokens, options, callback);
  }
  diffWithOptionsObj(oldTokens, newTokens, options, callback) {
    var _a;
    const done = (value) => {
      value = this.postProcess(value, options);
      if (callback) {
        setTimeout(function() {
          callback(value);
        }, 0);
        return void 0;
      } else {
        return value;
      }
    };
    const newLen = newTokens.length, oldLen = oldTokens.length;
    let editLength = 1;
    let maxEditLength = newLen + oldLen;
    if (options.maxEditLength != null) {
      maxEditLength = Math.min(maxEditLength, options.maxEditLength);
    }
    const maxExecutionTime = (_a = options.timeout) !== null && _a !== void 0 ? _a : Infinity;
    const abortAfterTimestamp = Date.now() + maxExecutionTime;
    const bestPath = [{ oldPos: -1, lastComponent: void 0 }];
    let newPos = this.extractCommon(bestPath[0], newTokens, oldTokens, 0, options);
    if (bestPath[0].oldPos + 1 >= oldLen && newPos + 1 >= newLen) {
      return done(this.buildValues(bestPath[0].lastComponent, newTokens, oldTokens));
    }
    let minDiagonalToConsider = -Infinity, maxDiagonalToConsider = Infinity;
    const execEditLength = () => {
      for (let diagonalPath = Math.max(minDiagonalToConsider, -editLength); diagonalPath <= Math.min(maxDiagonalToConsider, editLength); diagonalPath += 2) {
        let basePath;
        const removePath = bestPath[diagonalPath - 1], addPath = bestPath[diagonalPath + 1];
        if (removePath) {
          bestPath[diagonalPath - 1] = void 0;
        }
        let canAdd = false;
        if (addPath) {
          const addPathNewPos = addPath.oldPos - diagonalPath;
          canAdd = addPath && 0 <= addPathNewPos && addPathNewPos < newLen;
        }
        const canRemove = removePath && removePath.oldPos + 1 < oldLen;
        if (!canAdd && !canRemove) {
          bestPath[diagonalPath] = void 0;
          continue;
        }
        if (!canRemove || canAdd && removePath.oldPos < addPath.oldPos) {
          basePath = this.addToPath(addPath, true, false, 0, options);
        } else {
          basePath = this.addToPath(removePath, false, true, 1, options);
        }
        newPos = this.extractCommon(basePath, newTokens, oldTokens, diagonalPath, options);
        if (basePath.oldPos + 1 >= oldLen && newPos + 1 >= newLen) {
          return done(this.buildValues(basePath.lastComponent, newTokens, oldTokens)) || true;
        } else {
          bestPath[diagonalPath] = basePath;
          if (basePath.oldPos + 1 >= oldLen) {
            maxDiagonalToConsider = Math.min(maxDiagonalToConsider, diagonalPath - 1);
          }
          if (newPos + 1 >= newLen) {
            minDiagonalToConsider = Math.max(minDiagonalToConsider, diagonalPath + 1);
          }
        }
      }
      editLength++;
    };
    if (callback) {
      (function exec() {
        setTimeout(function() {
          if (editLength > maxEditLength || Date.now() > abortAfterTimestamp) {
            return callback(void 0);
          }
          if (!execEditLength()) {
            exec();
          }
        }, 0);
      })();
    } else {
      while (editLength <= maxEditLength && Date.now() <= abortAfterTimestamp) {
        const ret = execEditLength();
        if (ret) {
          return ret;
        }
      }
    }
  }
  addToPath(path5, added, removed, oldPosInc, options) {
    const last = path5.lastComponent;
    if (last && !options.oneChangePerToken && last.added === added && last.removed === removed) {
      return {
        oldPos: path5.oldPos + oldPosInc,
        lastComponent: { count: last.count + 1, added, removed, previousComponent: last.previousComponent }
      };
    } else {
      return {
        oldPos: path5.oldPos + oldPosInc,
        lastComponent: { count: 1, added, removed, previousComponent: last }
      };
    }
  }
  extractCommon(basePath, newTokens, oldTokens, diagonalPath, options) {
    const newLen = newTokens.length, oldLen = oldTokens.length;
    let oldPos = basePath.oldPos, newPos = oldPos - diagonalPath, commonCount = 0;
    while (newPos + 1 < newLen && oldPos + 1 < oldLen && this.equals(oldTokens[oldPos + 1], newTokens[newPos + 1], options)) {
      newPos++;
      oldPos++;
      commonCount++;
      if (options.oneChangePerToken) {
        basePath.lastComponent = { count: 1, previousComponent: basePath.lastComponent, added: false, removed: false };
      }
    }
    if (commonCount && !options.oneChangePerToken) {
      basePath.lastComponent = { count: commonCount, previousComponent: basePath.lastComponent, added: false, removed: false };
    }
    basePath.oldPos = oldPos;
    return newPos;
  }
  equals(left, right, options) {
    if (options.comparator) {
      return options.comparator(left, right);
    } else {
      return left === right || !!options.ignoreCase && left.toLowerCase() === right.toLowerCase();
    }
  }
  removeEmpty(array) {
    const ret = [];
    for (let i = 0; i < array.length; i++) {
      if (array[i]) {
        ret.push(array[i]);
      }
    }
    return ret;
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  castInput(value, options) {
    return value;
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  tokenize(value, options) {
    return Array.from(value);
  }
  join(chars) {
    return chars.join("");
  }
  postProcess(changeObjects, options) {
    return changeObjects;
  }
  get useLongestToken() {
    return false;
  }
  buildValues(lastComponent, newTokens, oldTokens) {
    const components = [];
    let nextComponent;
    while (lastComponent) {
      components.push(lastComponent);
      nextComponent = lastComponent.previousComponent;
      delete lastComponent.previousComponent;
      lastComponent = nextComponent;
    }
    components.reverse();
    const componentLen = components.length;
    let componentPos = 0, newPos = 0, oldPos = 0;
    for (; componentPos < componentLen; componentPos++) {
      const component = components[componentPos];
      if (!component.removed) {
        if (!component.added && this.useLongestToken) {
          let value = newTokens.slice(newPos, newPos + component.count);
          value = value.map(function(value2, i) {
            const oldValue = oldTokens[oldPos + i];
            return oldValue.length > value2.length ? oldValue : value2;
          });
          component.value = this.join(value);
        } else {
          component.value = this.join(newTokens.slice(newPos, newPos + component.count));
        }
        newPos += component.count;
        if (!component.added) {
          oldPos += component.count;
        }
      } else {
        component.value = this.join(oldTokens.slice(oldPos, oldPos + component.count));
        oldPos += component.count;
      }
    }
    return components;
  }
};

// node_modules/diff/libesm/diff/array.js
var ArrayDiff = class extends Diff {
  tokenize(value) {
    return value.slice();
  }
  join(value) {
    return value;
  }
  removeEmpty(value) {
    return value;
  }
};
var arrayDiff = new ArrayDiff();
function diffArrays(oldArr, newArr, options) {
  return arrayDiff.diff(oldArr, newArr, options);
}

// src/shared/line-history.ts
var hash = (text) => createHash("sha256").update(text).digest("base64url").slice(0, 22);
var lines = (text) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
var maximum = 1024 * 1024;
function readText(repo, file) {
  const { absPath } = assertPathInsideRepo(repo, file);
  const stat = fs3.lstatSync(absPath);
  if (!stat.isFile() || stat.size > maximum) throw new Error("\u4E0D\u652F\u6301\u7684\u6587\u4EF6");
  const text = fs3.readFileSync(absPath, "utf8");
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
function advance(prev, hashes, owner) {
  const edits = diffArrays(prev.hashes, hashes, { timeout: 60, maxEditLength: 4e3 });
  if (!edits || !prev.tags) return { hashes, conflict: true };
  const tags = [];
  let index = 0;
  for (const edit of edits) {
    for (let n = 0; n < edit.count; n++) {
      if (edit.added) {
        tags.push("+" + owner);
        continue;
      }
      while (prev.tags[index]?.startsWith("-")) tags.push(prev.tags[index++]);
      const tag = prev.tags[index++];
      if (!edit.removed) tags.push(tag);
      else if (tag === "=") tags.push("-" + owner);
      else if (tag !== "+" + owner) return { hashes, conflict: true };
    }
  }
  return { hashes, base: prev.base, tags: tags.concat(prev.tags.slice(index)) };
}
async function observeLines(repo, file, untracked, prev, owner, wasClean) {
  const hashes = readText(repo, file).map(hash);
  if (prev?.conflict) return { hashes, conflict: true };
  if (prev?.tags) return advance(prev, hashes, owner);
  if (!owner || !wasClean && !prev) return { hashes };
  const text = await original(repo, file, untracked);
  const baseLines = lines(text);
  let start = { hashes: baseLines.map(hash), tags: baseLines.map(() => "="), base: hash(text) };
  if (prev) start = advance(start, prev.hashes, "");
  return advance(start, hashes, owner);
}

// src/shared/store.ts
import crypto from "node:crypto";
import fs4 from "node:fs";
import os from "node:os";
import path3 from "node:path";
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
    return path3.resolve(explicitDataDir.trim());
  }
  if (process.env.AGY_GIT_DATA_DIR && process.env.AGY_GIT_DATA_DIR.trim()) {
    return path3.resolve(process.env.AGY_GIT_DATA_DIR.trim());
  }
  if (process.env.PLUGIN_DATA && process.env.PLUGIN_DATA.trim()) {
    return path3.resolve(process.env.PLUGIN_DATA.trim());
  }
  return path3.join(os.homedir(), ".gemini", "config", "plugins", "agy-git", ".data");
}
function repoHash(repoRoot) {
  return crypto.createHash("sha1").update(path3.resolve(repoRoot)).digest("hex").slice(0, 16);
}
function readJsonSafe(filePath, fallback) {
  try {
    if (!fs4.existsSync(filePath)) return fallback;
    const raw = fs4.readFileSync(filePath, "utf8");
    if (!raw.trim()) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function writeJsonAtomic(filePath, data, mode) {
  const dir = path3.dirname(filePath);
  fs4.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  fs4.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { mode, flag: "wx" });
  fs4.renameSync(tmpPath, filePath);
}
var PluginStore = class {
  dataDir;
  constructor(dataDir) {
    this.dataDir = resolveDataDir(dataDir);
  }
  runtimePath() {
    return path3.join(this.dataDir, "runtime.json");
  }
  prefsPath() {
    return path3.join(this.dataDir, "state.json");
  }
  updatePath() {
    return path3.join(this.dataDir, "update.json");
  }
  repoDir(repoRoot) {
    return path3.join(this.dataDir, "repos", repoHash(repoRoot));
  }
  sessionsPath(repoRoot) {
    return path3.join(this.repoDir(repoRoot), "sessions.json");
  }
  snapshotPath(repoRoot) {
    return path3.join(this.repoDir(repoRoot), "snapshot.json");
  }
  draftPath(repoRoot) {
    return path3.join(this.repoDir(repoRoot), "draft.json");
  }
  lockPath(repoRoot) {
    return path3.join(this.repoDir(repoRoot), ".lock");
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
      fs4.mkdirSync(path3.dirname(lockFile), { recursive: true });
      const deadline = Date.now() + REPO_LOCK_TIMEOUT_MS;
      while (Date.now() < deadline) {
        try {
          fd = fs4.openSync(lockFile, "wx", 384);
          fs4.writeFileSync(fd, `${process.pid}:${Date.now()}
`);
          acquired = true;
          break;
        } catch (err) {
          const code = err?.code;
          if (code !== "EEXIST") break;
          try {
            const stat = fs4.statSync(lockFile);
            if (Date.now() - stat.mtimeMs > REPO_LOCK_STALE_MS) {
              fs4.rmSync(lockFile, { force: true });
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
          fs4.closeSync(fd);
        } catch {
        }
      }
      if (acquired) {
        try {
          fs4.rmSync(lockFile, { force: true });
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
      resolvedRepo = path3.resolve(patch.activeRepoRoot);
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
      current.activeWorkspacePath = path3.resolve(patch.activeWorkspacePath);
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
    const id = crypto.createHash("sha256").update(requestId).digest("hex");
    return path3.join(this.repoDir(repoRoot), "draft-replies", id + ".json");
  }
  saveDraftReply(repoRoot, draft) {
    if (!draft.requestId) throw new Error("\u7F3A\u5C11\u8BF7\u6C42\u7F16\u53F7");
    const file = this.replyPath(repoRoot, draft.requestId);
    const dir = path3.dirname(file);
    writeJsonAtomic(file, draft);
    for (const name of fs4.readdirSync(dir)) {
      if (!name.endsWith(".json")) continue;
      const candidate = path3.join(dir, name);
      const stat = fs4.statSync(candidate, { throwIfNoEntry: false });
      if (stat && Date.now() - stat.mtimeMs > 3e5) fs4.rmSync(candidate, { force: true });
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
      if (fs4.existsSync(p)) fs4.rmSync(p, { force: true });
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

// src/hook/index.ts
var EXPLICIT_FILE_TOOLS = /* @__PURE__ */ new Set([
  "edit_file",
  "write_file",
  "write_to_file",
  "delete_file",
  "remove_file",
  "rename_file",
  "move_file",
  "replace_file_content",
  "multi_replace_file_content"
]);
var EXPLICIT_PATH_KEYS = [
  "Path",
  "path",
  "TargetFile",
  "targetFile",
  "filePath",
  "SourcePath",
  "sourcePath",
  "DestPath",
  "destPath",
  "OldPath",
  "oldPath",
  "NewPath",
  "newPath",
  "from",
  "to"
];
var LINE_HISTORY_MAX_FILE_BYTES = 1024 * 1024;
var LINE_HISTORY_TOTAL_BUDGET_BYTES = 4 * 1024 * 1024;
var LINE_HISTORY_DEADLINE_MS = 2500;
function statFileEntry(repoRoot, entry) {
  const absPath = path4.join(repoRoot, entry.path);
  let mtimeMs = -1;
  let size = -1;
  try {
    const st = fs5.lstatSync(absPath);
    mtimeMs = st.mtimeMs;
    size = st.size;
  } catch {
  }
  return {
    status: entry.statusCode,
    mtimeMs,
    size
  };
}
function isSameHead(prev, head) {
  return prev.head !== void 0 && prev.head === head;
}
function stripStaleLines(info) {
  return {
    status: info.status,
    mtimeMs: info.mtimeMs,
    size: info.size
  };
}
function entryChangedFromPrev(prevInfo, currInfo) {
  return !prevInfo || prevInfo.status !== currInfo.status || prevInfo.mtimeMs !== currInfo.mtimeMs || prevInfo.size !== currInfo.size;
}
async function readHeadHash(repoRoot, isInitialCommit) {
  return isInitialCommit ? "" : (await runGit(repoRoot, ["rev-parse", "HEAD"])).stdout.trim();
}
async function captureBaselineSnapshot(repoRoot, prev, summary) {
  const head = await readHeadHash(repoRoot, summary.isInitialCommit);
  const sameHead = isSameHead(prev, head);
  const files = /* @__PURE__ */ Object.create(null);
  let budget = LINE_HISTORY_TOTAL_BUDGET_BYTES;
  const deadline = Date.now() + LINE_HISTORY_DEADLINE_MS;
  for (const entry of summary.files) {
    const info = statFileEntry(repoRoot, entry);
    files[entry.path] = info;
    const old = prev.files[entry.path];
    if (sameHead && old?.lines && old.mtimeMs === info.mtimeMs && old.size === info.size) {
      info.lines = old.lines;
    } else if (info.size >= 0 && info.size <= LINE_HISTORY_MAX_FILE_BYTES && info.size <= budget && Date.now() < deadline) {
      try {
        info.lines = await observeLines(
          repoRoot,
          entry.path,
          entry.untracked,
          sameHead ? old?.lines : void 0,
          "",
          !old && sameHead
        );
        budget -= info.size;
      } catch {
      }
    }
  }
  return {
    head,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    files
  };
}
async function updateSnapshotTargets(repoRoot, prev, summary, owner, targets) {
  const head = await readHeadHash(repoRoot, summary.isInitialCommit);
  const sameHead = isSameHead(prev, head);
  const summaryByPath = new Map(summary.files.map((e) => [e.path, e]));
  const files = /* @__PURE__ */ Object.create(null);
  for (const [relPath, oldInfo] of Object.entries(prev.files)) {
    if (targets.has(relPath) || !summaryByPath.has(relPath)) continue;
    files[relPath] = sameHead ? oldInfo : stripStaleLines(oldInfo);
  }
  let budget = LINE_HISTORY_TOTAL_BUDGET_BYTES;
  const deadline = Date.now() + LINE_HISTORY_DEADLINE_MS;
  for (const relPath of targets) {
    const entry = summaryByPath.get(relPath);
    if (!entry) continue;
    const info = statFileEntry(repoRoot, entry);
    files[entry.path] = info;
    const old = prev.files[entry.path];
    if (info.size >= 0 && info.size <= LINE_HISTORY_MAX_FILE_BYTES && info.size <= budget && Date.now() < deadline) {
      try {
        info.lines = await observeLines(
          repoRoot,
          entry.path,
          entry.untracked,
          sameHead ? old?.lines : void 0,
          owner,
          !old && sameHead
        );
        budget -= info.size;
      } catch {
      }
    }
  }
  return {
    head,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    files
  };
}
async function captureDiffSnapshot(repoRoot, prev, summary, owner, onChanged) {
  const head = await readHeadHash(repoRoot, summary.isInitialCommit);
  const sameHead = isSameHead(prev, head);
  const files = /* @__PURE__ */ Object.create(null);
  const changedEntries = [];
  for (const entry of summary.files) {
    const info = statFileEntry(repoRoot, entry);
    files[entry.path] = info;
    const old = prev.files[entry.path];
    if (entryChangedFromPrev(old, info)) {
      changedEntries.push(entry);
    } else if (sameHead && old?.lines) {
      info.lines = old.lines;
    }
  }
  const changedPaths = changedEntries.map((e) => e.path);
  if (changedPaths.length > 0) {
    onChanged(changedPaths);
  }
  let budget = LINE_HISTORY_TOTAL_BUDGET_BYTES;
  const deadline = Date.now() + LINE_HISTORY_DEADLINE_MS;
  for (const entry of changedEntries) {
    const info = files[entry.path];
    const old = prev.files[entry.path];
    if (info.size >= 0 && info.size <= LINE_HISTORY_MAX_FILE_BYTES && info.size <= budget && Date.now() < deadline) {
      try {
        info.lines = await observeLines(
          repoRoot,
          entry.path,
          entry.untracked,
          sameHead ? old?.lines : void 0,
          owner,
          !old && sameHead
        );
        budget -= info.size;
      } catch {
      }
    }
  }
  return {
    head,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    files
  };
}
function extractExplicitFilePaths(toolName, args, baseCwd) {
  if (!args || typeof args !== "object") return [];
  const collected = [];
  const toolCwd = typeof args.cwd === "string" && args.cwd.trim() ? args.cwd.trim() : baseCwd;
  if (EXPLICIT_FILE_TOOLS.has(toolName)) {
    for (const key of EXPLICIT_PATH_KEYS) {
      const val = args[key];
      if (typeof val === "string" && val.trim()) {
        collected.push(path4.isAbsolute(val) ? val : path4.resolve(toolCwd, val));
      }
    }
  }
  if (toolName.includes("apply_edits")) {
    let edits = args.edits;
    if (typeof edits === "string") {
      try {
        edits = JSON.parse(edits);
      } catch {
        edits = [];
      }
    }
    if (Array.isArray(edits)) {
      for (const item of edits) {
        if (item && typeof item === "object" && typeof item.path === "string") {
          const p = item.path.trim();
          if (p) {
            collected.push(path4.isAbsolute(p) ? p : path4.resolve(toolCwd, p));
          }
        }
      }
    }
  }
  return collected;
}
function isSnapshotDiffTool(toolName, args) {
  if (!toolName) return false;
  if (toolName.startsWith("mcp_agy-git_")) return false;
  if (toolName === "call_mcp_tool") {
    const serverName = typeof args?.ServerName === "string" ? args.ServerName.trim() : "";
    if (serverName === "agy-git_git") return false;
    return true;
  }
  return toolName === "run_command" || toolName === "manage_task" || toolName === "apply_patch" || toolName.includes("run_checks") || toolName.startsWith("mcp_");
}
function inferAppDataDir(payload, conversationId) {
  const artifactDir = payload.artifactDirectoryPath?.trim();
  if (artifactDir && path4.isAbsolute(artifactDir)) {
    const parent = path4.dirname(artifactDir);
    if (path4.basename(artifactDir) === conversationId && path4.basename(parent) === "brain") {
      return path4.dirname(parent);
    }
  }
  const transcriptPath = payload.transcriptPath?.trim();
  if (transcriptPath && path4.isAbsolute(transcriptPath)) {
    const marker = `${path4.sep}brain${path4.sep}${conversationId}${path4.sep}`;
    const idx = transcriptPath.indexOf(marker);
    if (idx > 0) {
      return transcriptPath.slice(0, idx);
    }
  }
  const envDir = process.env.ANTIGRAVITY_APP_DATA_DIR?.trim();
  return envDir && path4.isAbsolute(envDir) ? envDir : void 0;
}
async function handleHookPayload(payload, explicitDataDir) {
  const store = new PluginStore(explicitDataDir);
  const eventName = payload.hookEventName ?? "";
  const rawConversationId = payload.conversationId?.trim();
  const conversationId = rawConversationId ? await resolveRootConversationId(rawConversationId, inferAppDataDir(payload, rawConversationId)) : void 0;
  const isSubagent = Boolean(rawConversationId && conversationId && conversationId !== rawConversationId);
  const cwd = payload.cwd?.trim();
  const workspaces = (payload.workspacePaths ?? []).filter((p) => typeof p === "string" && path4.isAbsolute(p));
  const candidateDir = cwd && path4.isAbsolute(cwd) && (!workspaces.length || workspaces.some((root) => cwd === root || cwd.startsWith(root + path4.sep))) ? cwd : workspaces[0];
  if (!candidateDir) {
    if (conversationId) store.updateRuntime({ activeConversationId: conversationId });
    return {};
  }
  const repoRoot = await findRepoRoot(candidateDir);
  store.updateRuntime({
    activeRepoRoot: repoRoot,
    activeWorkspacePath: candidateDir,
    activeConversationId: conversationId,
    activeRepoConvId: conversationId,
    // The process environment may identify a sidecar shared by all projects.
    projectId: payload.projectId?.trim(),
    conversationIdForRepo: conversationId
  });
  if (!repoRoot || !conversationId) {
    return {};
  }
  const sessionMeta = isSubagent ? {} : {
    lastUserInput: payload.lastUserInput,
    transcriptPath: payload.transcriptPath
  };
  if (eventName === "SessionStart") {
    await store.withRepoLock(repoRoot, async () => {
      if (!isSubagent) {
        store.upsertSessionMeta(repoRoot, conversationId, {
          transcriptPath: payload.transcriptPath,
          firstUserInput: payload.lastUserInput
        });
      }
      const summary = await getRepoStatus(repoRoot);
      store.pruneCleanSessionFiles(repoRoot, new Set(summary.files.map((f) => f.path)));
      if (!isSubagent) {
        const snapshot = await captureBaselineSnapshot(repoRoot, store.getSnapshot(repoRoot), summary);
        store.saveSnapshot(repoRoot, snapshot);
      }
    });
    return {};
  }
  if (eventName === "PreInvocation") {
    const isTurnStart = payload.invocationNum === void 0 || payload.invocationNum === 0;
    await store.withRepoLock(repoRoot, async () => {
      if (!isSubagent) {
        store.upsertSessionMeta(repoRoot, conversationId, sessionMeta);
      }
      if (isTurnStart && !isSubagent) {
        const summary = await getRepoStatus(repoRoot);
        store.pruneCleanSessionFiles(repoRoot, new Set(summary.files.map((f) => f.path)));
        const snapshot = await captureBaselineSnapshot(repoRoot, store.getSnapshot(repoRoot), summary);
        store.saveSnapshot(repoRoot, snapshot);
      }
    });
    return {};
  }
  if (eventName === "PostToolUse") {
    const toolName = String(payload.toolCall?.name ?? "").trim();
    const baseCwd = candidateDir || repoRoot;
    const explicitAbsPaths = extractExplicitFilePaths(toolName, payload.toolCall?.args, baseCwd);
    if (explicitAbsPaths.length > 0) {
      const relFiles = [];
      for (const abs of explicitAbsPaths) {
        try {
          const { relPath } = assertPathInsideRepo(repoRoot, abs);
          relFiles.push(relPath);
        } catch {
        }
      }
      if (relFiles.length === 0) {
        return {};
      }
      const targetSet = new Set(relFiles);
      await store.withRepoLock(repoRoot, async () => {
        const prevSnap = store.getSnapshot(repoRoot);
        const summary = await getRepoStatus(repoRoot);
        const summaryByPath = new Map(summary.files.map((f) => [f.path, f]));
        store.pruneCleanSessionFiles(repoRoot, new Set(summaryByPath.keys()));
        const filesToRecord = payload.error ? relFiles.filter((relPath) => {
          const entry = summaryByPath.get(relPath);
          if (!entry) return false;
          return entryChangedFromPrev(prevSnap.files[relPath], statFileEntry(repoRoot, entry));
        }) : relFiles;
        if (filesToRecord.length > 0) {
          store.recordSessionFiles(repoRoot, conversationId, filesToRecord, {
            toolName,
            ...sessionMeta
          });
        }
        const nextSnap = await updateSnapshotTargets(
          repoRoot,
          prevSnap,
          summary,
          conversationId,
          payload.error ? new Set(filesToRecord) : targetSet
        );
        store.saveSnapshot(repoRoot, nextSnap);
      });
      return {};
    }
    if (isSnapshotDiffTool(toolName, payload.toolCall?.args)) {
      await store.withRepoLock(repoRoot, async () => {
        const prevSnap = store.getSnapshot(repoRoot);
        const summary = await getRepoStatus(repoRoot);
        store.pruneCleanSessionFiles(repoRoot, new Set(summary.files.map((f) => f.path)));
        const currSnap = await captureDiffSnapshot(
          repoRoot,
          prevSnap,
          summary,
          conversationId,
          (changedFiles) => {
            store.recordSessionFiles(repoRoot, conversationId, changedFiles, {
              toolName,
              ...sessionMeta
            });
          }
        );
        store.saveSnapshot(repoRoot, currSnap);
      });
      return {};
    }
  }
  return {};
}
async function readStdinText() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}
async function main() {
  try {
    const raw = await readStdinText();
    if (!raw.trim()) {
      process.stdout.write("{}");
      return;
    }
    const payload = JSON.parse(raw);
    const result = await handleHookPayload(payload);
    process.stdout.write(JSON.stringify(result));
  } catch {
    process.stdout.write("{}");
  }
}
var entryScript = process.argv[1] ? path4.basename(process.argv[1]) : "";
if (entryScript === "hook.mjs" || !process.env.VITEST) {
  void main();
}
export {
  handleHookPayload
};
