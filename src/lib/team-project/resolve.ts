import { replaceWorkingTree, REPO_DIR, stageAllAndCommit, treeAtCommit, type GitFs } from "./fs";
import { mergeOneFile } from "./merge";
import type { PlannedCommit } from "./stale-copy";

/**
 * Commit an upload's coach-resolved conflicts on top of `openSha`, the commit
 * where they opened. A `null` resolution deletes the path. Tip work saved after
 * `openSha` is merged back on top, and the newer tip side wins any clash.
 */
export async function commitResolution(input: {
  fs: GitFs;
  dir?: string;
  openSha: string;
  headSha: string;
  resolutions: Map<string, Uint8Array | null>;
  message: string;
  laterMessage: string;
  name: string;
  email: string;
}): Promise<{ commits: PlannedCommit[]; headSha: string }> {
  const dir = input.dir ?? REPO_DIR;
  const opened = await treeAtCommit(input.fs, dir, input.openSha);
  const resolved = new Map(opened);
  for (const [path, bytes] of input.resolutions) {
    if (bytes) {
      resolved.set(path, bytes);
    } else {
      resolved.delete(path);
    }
  }

  await replaceWorkingTree(input.fs, resolved, dir);
  const resolveSha = await stageAllAndCommit({
    fs: input.fs,
    dir,
    message: input.message,
    name: input.name,
    email: input.email,
    parent: [input.openSha],
  });
  const resolveCommit = { sha: resolveSha, parentSha: input.openSha, message: input.message };
  if (input.headSha === input.openSha) {
    return { commits: [resolveCommit], headSha: resolveSha };
  }

  const later = await treeAtCommit(input.fs, dir, input.headSha);
  const merged = new Map<string, Uint8Array>();
  for (const path of new Set([...opened.keys(), ...resolved.keys(), ...later.keys()])) {
    const result = mergeOneFile(
      path,
      opened.get(path) ?? null,
      resolved.get(path) ?? null,
      later.get(path) ?? null,
    );
    const content = result.status === "conflict" ? result.theirs : result.content;
    if (content) {
      merged.set(path, content);
    }
  }

  await replaceWorkingTree(input.fs, merged, dir);
  const mergeSha = await stageAllAndCommit({
    fs: input.fs,
    dir,
    message: input.laterMessage,
    name: input.name,
    email: input.email,
    parent: [input.headSha, resolveSha],
  });
  return {
    commits: [resolveCommit, { sha: mergeSha, parentSha: input.headSha, message: input.laterMessage }],
    headSha: mergeSha,
  };
}
