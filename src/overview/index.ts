import { startDesktop } from './desktop.js';

// File names from git status are literal, including brackets and wildcards.
process.env.GIT_LITERAL_PATHSPECS = '1';
if (typeof WebSocket !== 'undefined') void startDesktop();
else console.warn('[agy-git] 桌面概览按钮需要 Node.js 22 或更高版本');
