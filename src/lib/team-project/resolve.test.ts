import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createMemFs,
  initRepo,
  listCommitOids,
  REPO_DIR,
  stageAllAndCommit,
  treeAtCommit,
  type GitFs,
} from "./fs";
import { commitResolution } from "./resolve";
import { commitPlannedTrees, planUpload } from "./stale-copy";

const enc = (text: string) => new TextEncoder().encode(text);
const text = (bytes: Uint8Array | undefined) => (bytes ? new TextDecoder().decode(bytes) : null);

async function commitFiles(fs: GitFs, files: Record<string, string>, message: string) {
  for (const [path, data] of Object.entries(files)) {
    await fs.promises.writeFile(`${REPO_DIR}/${path}`, data);
  }
  return stageAllAndCommit({ fs, message, name: "Team", email: "team@students.local" });
}

/**
 * Kid downloads, a teammate changes menu.py, the kid's upload conflicts on menu.py,
 * then the tip keeps moving before a coach resolves.
 */
async function conflictThenTipMoves(later: Record<string, string>) {
  const { fs } = createMemFs();
  await initRepo(fs);
  const downloaded = await commitFiles(fs, { "menu.py": "menu v1\n", "flip.py": "flip 400\n" }, "start");
  const base = await treeAtCommit(fs, REPO_DIR, downloaded);
  const teamHead = await commitFiles(fs, { "menu.py": "menu v2 team\n" }, "team menu");
  const ours = await treeAtCommit(fs, REPO_DIR, teamHead);
  const upload = new Map(base);
  upload.set("menu.py", enc("menu kid\n"));

  const planned = planUpload({ base, ours, theirs: upload, olderBodies: new Map(), staleChoice: null });
  assert.equal(planned.needsChoice, false);
  if (planned.needsChoice) {
    throw new Error("unexpected stale prompt");
  }
  const [conflict] = planned.plan.conflicts;
  assert.equal(conflict?.path, "menu.py");
  const opened = await commitPlannedTrees({
    fs,
    parentSha: teamHead,
    headTree: ours,
    snapshot: planned.plan.snapshot,
    tip: planned.plan.tip,
    snapshotMessage: "Saved the uploaded files: kid",
    tipMessage: "kid",
    name: "Kid",
    email: "kid@students.local",
  });

  const laterSha = await commitFiles(fs, later, "after the conflict opened");
  return { fs, conflict, openSha: opened.headSha, laterSha };
}

async function resolve(
  s: Awaited<ReturnType<typeof conflictThenTipMoves>>,
  resolutions: Map<string, Uint8Array | null>,
) {
  return commitResolution({
    fs: s.fs,
    openSha: s.openSha,
    headSha: s.laterSha,
    resolutions,
    message: "Resolve conflicts from: kid",
    laterMessage: "Keep newer team changes after: kid",
    name: "Coach",
    email: "coach@example.com",
  });
}

describe("commitResolution", () => {
  it("keep team keeps tip work saved after the conflict opened", async () => {
    const s = await conflictThenTipMoves({
      "menu.py": "menu v3 team\n",
      "flip.py": "flip 700\n",
      "later.py": "later\n",
    });

    const committed = await resolve(s, new Map([["menu.py", s.conflict!.ours]]));

    const tip = await treeAtCommit(s.fs, REPO_DIR, committed.headSha);
    assert.equal(text(tip.get("menu.py")), "menu v3 team\n");
    assert.equal(text(tip.get("flip.py")), "flip 700\n");
    assert.equal(text(tip.get("later.py")), "later\n");
    assert.equal(committed.commits[0]?.parentSha, s.openSha);
    const history = await listCommitOids(s.fs, REPO_DIR, committed.headSha);
    assert.ok(history.includes(s.laterSha));
  });

  it("keep upload lands the upload and keeps later tip work on other files", async () => {
    const s = await conflictThenTipMoves({ "flip.py": "flip 700\n", "later.py": "later\n" });

    const committed = await resolve(s, new Map([["menu.py", s.conflict!.theirs]]));

    const tip = await treeAtCommit(s.fs, REPO_DIR, committed.headSha);
    assert.equal(text(tip.get("menu.py")), "menu kid\n");
    assert.equal(text(tip.get("flip.py")), "flip 700\n");
    assert.equal(text(tip.get("later.py")), "later\n");
  });

  it("later tip work wins when it clashes with the coach's pick", async () => {
    const s = await conflictThenTipMoves({ "menu.py": "menu v3 team\n" });

    const committed = await resolve(s, new Map([["menu.py", s.conflict!.theirs]]));

    const tip = await treeAtCommit(s.fs, REPO_DIR, committed.headSha);
    assert.equal(text(tip.get("menu.py")), "menu v3 team\n");
  });
});
