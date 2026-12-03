import type { JournalEntryItem } from "@/lib/journal";
import {
  buildJournalTimeline,
  groupByMonth,
  journalStats,
  seasonPoints,
  type JournalStat,
  type TimelineItem,
  type TimelineMonth,
} from "@/lib/journal-timeline";
import type { HomeMediaItem } from "@/lib/media";
import type { SessionRecord } from "@/lib/meetings";
import { isWorking } from "@/lib/mission-status";
import type { BoardMission } from "@/lib/missions-board";
import { buildSeasonTimeline, seasonSummary, type SeasonPoint } from "@/lib/season-timeline";
import { teamDateKey } from "@/lib/timezone";

import type { PlanSnapshot } from "./match-plan/server";
import { viewPlan, type PlanView } from "./match-plan/view";

export type JudgingPacketInput = {
  today: string;
  records: SessionRecord[];
  entries: JournalEntryItem[];
  homeMedia: HomeMediaItem[];
  seasonEvents: { id: string; title: string; dayKey: string }[];
  board: Pick<BoardMission, "number" | "name" | "status">[];
  students: { id: string; name: string }[];
  robotCount: number;
  mediaCount: number;
  plan: PlanSnapshot;
};

export type AttendanceTotal = { id: string; name: string; here: number; of: number };

export type PacketMedia = { id: string; caption: string | null };

export type JudgingPacket = {
  today: string;
  season: { summary: string; dates: SeasonPoint[]; stats: JournalStat[] };
  missions: Pick<BoardMission, "number" | "name" | "status">[];
  attendance: AttendanceTotal[];
  months: TimelineMonth<TimelineItem>[];
  students: { id: string; name: string }[];
  plan: { view: PlanView; updatedAt: Date | null; updatedByName: string | null };
};

export function buildJudgingPacket(input: JudgingPacketInput): JudgingPacket {
  const { today, records, entries, board, students, plan } = input;
  const points = seasonPoints(entries, input.seasonEvents);
  const starts = records.map((record) => record.startsAt.getTime());
  const timeline = buildSeasonTimeline({
    points,
    today,
    firstMeetingDay: starts.length > 0 ? teamDateKey(new Date(Math.min(...starts))) : null,
  });
  const attendanceMeetings = records.filter((record) => record.attendees.length > 0);
  const oldestFirst = buildJournalTimeline({ records, entries, homeMedia: input.homeMedia }).sort(
    (left, right) => left.at.getTime() - right.at.getTime(),
  );

  return {
    today,
    season: {
      summary: seasonSummary(timeline),
      dates: [...points].sort((left, right) => left.dayKey.localeCompare(right.dayKey)),
      stats: journalStats({
        meetings: records.length,
        working: board.filter((item) => isWorking(item.status)).length,
        missions: board.length,
        robotUpdates: input.robotCount,
        media: input.mediaCount,
      }),
    },
    missions: board,
    attendance: students.map((student) => ({
      id: student.id,
      name: student.name,
      here: attendanceMeetings.filter((record) => record.attendees.some((person) => person.id === student.id))
        .length,
      of: attendanceMeetings.length,
    })),
    months: groupByMonth(oldestFirst),
    students,
    plan: { view: viewPlan(plan.plan), updatedAt: plan.updatedAt, updatedByName: plan.updatedByName },
  };
}

export function splitMedia(media: readonly { id: string; contentType: string; caption: string | null }[]): {
  photos: PacketMedia[];
  videos: PacketMedia[];
} {
  const ofType = (prefix: string) =>
    media
      .filter((item) => item.contentType.startsWith(prefix))
      .map((item) => ({ id: item.id, caption: item.caption?.trim() || null }));
  return { photos: ofType("image/"), videos: ofType("video/") };
}
