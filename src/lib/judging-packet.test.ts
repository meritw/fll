import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildJudgingPacket, splitMedia, type JudgingPacket, type JudgingPacketInput } from "./judging-packet";
import type { JournalEntryItem } from "./journal";
import type { TimelineItem } from "./journal-timeline";
import type { HomeMediaItem } from "./media";
import type { SessionRecord } from "./meetings";
import { SEED_PLAN, type MatchPlan } from "./match-plan/plan";
import { teamDateKey } from "./timezone";

const ava = { id: "s-ava", name: "Ava" };
const ben = { id: "s-ben", name: "Ben" };
const cy = { id: "s-cy", name: "Cy" };

function record(id: string, startsAt: string, extra: Partial<SessionRecord> = {}): SessionRecord {
  const start = new Date(startsAt);
  return {
    id,
    startsAt: start,
    endsAt: new Date(start.getTime() + 2 * 60 * 60 * 1000),
    title: null,
    summary: null,
    sessionNumber: null,
    dayKey: teamDateKey(start),
    attendees: [],
    progress: [],
    actions: [],
    lessons: [],
    otherNotes: [],
    media: [],
    robot: [],
    missionNotes: [],
    ...extra,
  };
}

function entry(id: string, createdAt: string, extra: Partial<JournalEntryItem> = {}): JournalEntryItem {
  return {
    id,
    title: null,
    body: `Body of ${id}`,
    milestone: false,
    fromHome: false,
    createdAt: new Date(createdAt),
    authorName: "Coach Bob",
    authorId: "u-bob",
    relatedMeeting: null,
    media: [],
    ...extra,
  };
}

function linkedTo(meeting: SessionRecord): JournalEntryItem["relatedMeeting"] {
  return { id: meeting.id, startsAt: meeting.startsAt, title: meeting.title, sessionNumber: meeting.sessionNumber };
}

function homePhoto(id: string, createdAt: string): HomeMediaItem {
  return {
    id,
    contentType: "image/jpeg",
    caption: null,
    createdAt: new Date(createdAt),
    uploaderName: "Ava's mom",
    uploaderId: "u-parent",
  };
}

function packet(overrides: Partial<JudgingPacketInput>): JudgingPacket {
  return buildJudgingPacket({
    today: "2026-12-02",
    records: [],
    entries: [],
    homeMedia: [],
    seasonEvents: [],
    board: [],
    students: [ava, ben, cy],
    robotCount: 0,
    mediaCount: 0,
    plan: { plan: SEED_PLAN, updatedAt: null, updatedByName: null },
    ...overrides,
  });
}

function describeItem(item: TimelineItem) {
  switch (item.kind) {
    case "session":
      return `session ${item.record.id}`;
    case "milestone":
    case "note":
      return `${item.kind} ${item.entry.id}`;
    case "homeMedia":
      return `homeMedia ${item.dayKey} ${item.media.map((media) => media.id).join(",")}`;
  }
}

function outline(built: JudgingPacket) {
  return built.months.map((month) => ({ id: month.id, label: month.label, items: month.items.map(describeItem) }));
}

describe("judging packet timeline", () => {
  it("reads oldest first, grouped by month in the team time zone", () => {
    const built = packet({
      records: [
        record("s3", "2026-10-20T22:00:00Z"),
        record("s2-sep30-evening", "2026-10-01T01:30:00Z"),
        record("s1", "2026-09-15T22:00:00Z"),
      ],
      entries: [entry("n1", "2026-11-03T15:00:00Z")],
    });
    assert.deepEqual(outline(built), [
      { id: "m-2026-09", label: "September 2026", items: ["session s1", "session s2-sep30-evening"] },
      { id: "m-2026-10", label: "October 2026", items: ["session s3"] },
      { id: "m-2026-11", label: "November 2026", items: ["note n1"] },
    ]);
  });

  it("keeps a meeting's notes inside the meeting and gives milestones and loose notes their own items", () => {
    const meeting = record("s1", "2026-10-06T22:00:00Z", {
      sessionNumber: 4,
      otherNotes: [
        {
          id: "n-linked",
          title: null,
          body: "Body of n-linked",
          createdAt: new Date("2026-10-06T22:00:00Z"),
          authorName: "Coach Bob",
        },
      ],
    });
    const built = packet({
      records: [meeting],
      entries: [
        entry("n-loose", "2026-10-12T14:00:00Z"),
        entry("ms-linked-saved-later", "2026-10-09T12:00:00Z", {
          milestone: true,
          title: "First full run",
          relatedMeeting: linkedTo(meeting),
        }),
        entry("n-home", "2026-10-08T00:30:00Z", { fromHome: true }),
        entry("n-linked", "2026-10-06T22:00:00Z", { relatedMeeting: linkedTo(meeting) }),
      ],
    });
    assert.deepEqual(outline(built), [
      {
        id: "m-2026-10",
        label: "October 2026",
        items: ["session s1", "milestone ms-linked-saved-later", "note n-home", "note n-loose"],
      },
    ]);
  });

  it("makes one item per team day of home photos, split at New York midnight", () => {
    const built = packet({
      homeMedia: [
        homePhoto("h3", "2026-10-11T04:30:00Z"),
        homePhoto("h2", "2026-10-11T03:30:00Z"),
        homePhoto("h1", "2026-10-10T15:00:00Z"),
      ],
    });
    assert.deepEqual(outline(built), [
      {
        id: "m-2026-10",
        label: "October 2026",
        items: ["homeMedia 2026-10-10 h2,h1", "homeMedia 2026-10-11 h3"],
      },
    ]);
  });
});

describe("judging packet attendance", () => {
  it("counts only meetings that took attendance and lists every student", () => {
    const built = packet({
      records: [
        record("s3", "2026-10-20T22:00:00Z", {
          progress: [
            {
              id: "p1",
              kind: "progress",
              body: "Built the arm",
              createdAt: new Date("2026-10-20T22:30:00Z"),
              authorName: "Ben",
            },
          ],
        }),
        record("s2", "2026-10-13T22:00:00Z", { attendees: [ava] }),
        record("s1", "2026-10-06T22:00:00Z", { attendees: [ava, ben] }),
      ],
    });
    assert.deepEqual(built.attendance, [
      { id: "s-ava", name: "Ava", here: 2, of: 2 },
      { id: "s-ben", name: "Ben", here: 1, of: 2 },
      { id: "s-cy", name: "Cy", here: 0, of: 2 },
    ]);
  });
});

describe("judging packet season", () => {
  const meeting = record("s2", "2026-09-20T22:00:00Z", { sessionNumber: 3 });
  const built = packet({
    today: "2026-10-02",
    records: [meeting, record("s1", "2026-09-01T22:00:00Z")],
    entries: [
      entry("run", "2026-11-01T15:00:00Z", {
        milestone: true,
        title: "First full run",
        relatedMeeting: linkedTo(meeting),
      }),
      entry("scored", "2026-10-05T23:00:00Z", {
        milestone: true,
        body: "Scored M03 every time\nIt took six tries",
      }),
      entry("plain", "2026-10-07T23:00:00Z"),
    ],
    seasonEvents: [
      { id: "q", title: "Qualifier", dayKey: "2026-12-12" },
      { id: "s", title: "Scrimmage", dayKey: "2026-11-14" },
      { id: "k", title: "Kickoff", dayKey: "2026-08-25" },
    ],
    board: [
      { number: 1, name: "Drone Survey", status: "every" },
      { number: 2, name: "Exploding Seeds", status: "some" },
      { number: 3, name: "Flip the Rock", status: "trying" },
      { number: 4, name: "Lucky Leaves", status: "none" },
    ],
    robotCount: 1,
    mediaCount: 12,
  });

  it("merges coach dates and milestones in day order", () => {
    assert.deepEqual(
      built.season.dates.map(({ dayKey, label, kind }) => ({ dayKey, label, kind })),
      [
        { dayKey: "2026-08-25", label: "Kickoff", kind: "event" },
        { dayKey: "2026-09-20", label: "First full run", kind: "milestone" },
        { dayKey: "2026-10-05", label: "Scored M03 every time", kind: "milestone" },
        { dayKey: "2026-11-14", label: "Scrimmage", kind: "event" },
        { dayKey: "2026-12-12", label: "Qualifier", kind: "event" },
      ],
    );
  });

  it("sums up the season from kickoff to the qualifier", () => {
    assert.equal(built.season.summary, "Week 6 · 35% of the way to Qualifier · 11 weeks to go");
    assert.deepEqual(built.season.stats, [
      { value: "2", label: "meetings" },
      { value: "2 of 4", label: "missions working" },
      { value: "1", label: "robot update" },
      { value: "12", label: "photos and videos" },
    ]);
  });
});

describe("judging packet match plan", () => {
  it("totals the plan it is given", () => {
    const plan: MatchPlan = {
      runs: [
        {
          id: "r1",
          launcher: "Ava",
          start: "RED",
          end: "RED",
          loadout: { front: "Claw", rear: "", other: "" },
          time: { bestSec: 30, worstSec: 40 },
          missions: [
            { id: "m1", code: 1, uses: "front", points: 20, notes: "" },
            { id: "m2", code: 3, uses: "none", points: 15, notes: "" },
          ],
          path: [],
          toolChangeBefore: { time: { bestSec: 15, worstSec: 25 }, note: "" },
        },
        {
          id: "r2",
          launcher: "Ben",
          start: "RED",
          end: "BLUE",
          loadout: { front: "", rear: "Lifter", other: "" },
          time: { bestSec: 25, worstSec: 35 },
          missions: [{ id: "m3", code: 12, uses: "rear", points: 30, notes: "" }],
          path: [],
          toolChangeBefore: { time: { bestSec: 10, worstSec: 20 }, note: "Swap fast" },
        },
      ],
    };
    const updatedAt = new Date("2026-11-30T23:15:00Z");
    const built = packet({ plan: { plan, updatedAt, updatedByName: "Coach Bob" } });
    assert.deepEqual(built.plan.view.totals, {
      points: 65,
      best: { sec: 65, leftSec: 85, over: false },
      worst: { sec: 95, leftSec: 55, over: false },
    });
    assert.equal(built.plan.updatedAt, updatedAt);
    assert.equal(built.plan.updatedByName, "Coach Bob");
  });
});

describe("splitMedia", () => {
  it("splits photos from videos in order, trims captions, and drops other files", () => {
    assert.deepEqual(
      splitMedia([
        { id: "v1", contentType: "video/mp4", caption: "   " },
        { id: "p1", contentType: "image/jpeg", caption: " Robot run " },
        { id: "f1", contentType: "application/pdf", caption: "Rubric" },
        { id: "p2", contentType: "image/heic", caption: null },
        { id: "v2", contentType: "video/quicktime", caption: "Final run" },
      ]),
      {
        photos: [
          { id: "p1", caption: "Robot run" },
          { id: "p2", caption: null },
        ],
        videos: [
          { id: "v1", caption: null },
          { id: "v2", caption: "Final run" },
        ],
      },
    );
  });
});
