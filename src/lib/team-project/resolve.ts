import { replaceWorkingTree, REPO_DIR, stageAllAndCommit, treeAtCommit, type GitFs } from "./fs";
import { mergeTrees } from "./merge";
import type { PlannedCommit } from "./stale-copy";

/** Commit an upload's coach-resolved conflicts. A `null` resolution deletes the path. */
export async function commitResolution(input: {
  fs: GitFs;
  dir?: string;
  headSha: string;
  base: Map<string, Uint8Array>;
  theirs: Map<string, Uint8Array>;
  resolutions: Map<string, Uint8Array | null>;
  message: string;
  name: string;
  email: string;
}): Promise<{ commits: PlannedCommit[]; headSha: string }> {
  const dir = input.dir ?? REPO_DIR;
  const ours = await treeAtCommit(input.fs, dir, input.headSha);

  // Re-merge auto paths, then overlay coach resolutions for conflict paths.
  // A conflict is omitted from the merge result. Keep the tip file until the
  // coach's choice replaces it, so a resolution cannot delete a teammate file.
  const { result } = mergeTrees(input.base, ours, input.theirs);
  for (const [path, bytes] of ours) {
    if (!result.has(path)) {
      result.set(path, bytes);
    }
  }
  for (const [path, bytes] of input.resolutions) {
    if (bytes) {
      result.set(path, bytes);
    } else {
      result.delete(path);
    }
  }

  await replaceWorkingTree(input.fs, result, dir);
  const sha = await stageAllAndCommit({
    fs: input.fs,
    dir,
    message: input.message,
    name: input.name,
    email: input.email,
  });
  return { commits: [{ sha, parentSha: input.headSha, message: input.message }], headSha: sha };
}
