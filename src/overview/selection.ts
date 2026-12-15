import fs from 'node:fs';
import path from 'node:path';
import { appendSessionTrailer, runGit } from '../shared/git.js';
import type { PluginStore } from '../shared/store.js';
import type { projectLines } from '../shared/line-history.js';

export type Selection = Map<string, Awaited<ReturnType<typeof projectLines>>>;

// Build a temporary index from HEAD. Never replace the working file with
// the projection, even briefly. Git hooks still run on the selected index.
export async function prepareSelection(
  repo: string, head: string | null, files: string[], selection: Selection, indexFile: string,
) {
  const git = async (args: string[], input?: string) => (await runGit(repo, args, { indexFile, input })).stdout;
  await git(['read-tree', head || '--empty']);
  const whole = files.filter(file => !selection.has(file));
  if (whole.length) await git(['add', '-A', '--', ...whole]);
  for (const [file, { text }] of selection) {
    const entry = await git(['ls-files', '--stage', '--', file]);
    const mode = entry ? entry.slice(0, 6) : (fs.statSync(path.join(repo, file)).mode & 0o111 ? '100755' : '100644');
    if (mode !== '100644' && mode !== '100755') throw new Error('共用文件类型不支持按行提交');
    const blob = (await git(['hash-object', '-w', '--stdin'], text)).trim();
    await git(['update-index', '--add', '--cacheinfo', mode, blob, file]);
  }
  const diff = await git(['diff', '--cached', '--no-ext-diff', '--no-textconv', '--no-renames']);
  if (!diff.trim()) throw new Error('本会话暂无可提交的改动');
  return {
    diff: Buffer.from(diff).subarray(0, 14 * 1024).toString(),
    async commit(
      store: PluginStore,
      message: string,
      trailer: string | undefined,
      staged: Set<string>,
      conversationId: string,
    ) {
      await git(['commit', '-F', '-'], appendSessionTrailer(message, trailer) + '\n');
      const hash = (await git(['rev-parse', 'HEAD'])).trim();
      const shortHash = hash.slice(0, 8);
      try {
        // Sync only the committed paths. All unrelated staged blobs remain intact.
        // For fully staged shared files, the existing index already contains
        // the other sessions' edits. Keep those edits staged.
        const sync = files.filter(file => !(selection.has(file) && staged.has(file)));
        if (sync.length) await runGit(repo, ['--literal-pathspecs', 'reset', '-q', hash, '--', ...sync]);
        await store.withRepoLock(repo, () => {
          const wholeFiles = files.filter(file => !selection.has(file));
          const partialFiles = files.filter(file => selection.has(file));
          if (wholeFiles.length) store.removeSessionFiles(repo, wholeFiles);
          if (partialFiles.length) store.removeSessionFiles(repo, partialFiles, conversationId);
          const snapshot = store.getSnapshot(repo);
          for (const file of files) {
            const projected = selection.get(file);
            if (projected && snapshot.files[file]) snapshot.files[file].lines = projected.next;
            else delete snapshot.files[file];
          }
          snapshot.head = hash;
          store.saveSnapshot(repo, snapshot);
        });
      } catch {
        throw new Error(`已提交 ${shortHash}，同步暂存区或会话记录失败，请检查 Git 面板`);
      }
      return { hash, shortHash, subject: message.split(/\r?\n/)[0], committedFiles: files };
    },
  };
}
