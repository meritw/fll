import { entryHeadline, journalEntryAt, type JournalEntryItem } from "@/lib/journal";
import type { HomeMediaItem } from "@/lib/media";
import type { SessionRecord } from "@/lib/meetings";
import type { SeasonPoint } from "@/lib/season-timeline";
import { teamDateKey, TEAM_TIME_ZONE } from "@/lib/timezone";

export type TimelineItem =
  | { kind: "session"; at: Date; record: SessionRecord }
  | { kind: "milestone"; at: Date; entry: JournalEntryItem }
  | { kind: "note"; at: Date; entry: JournalEntryItem }
  | { kind: "homeMedia"; at: Date; dayKey: string; media: HomeMediaItem[] };

export function buildJournalTimeline({
  records,
  entries,
  homeMedia,
}: {
  records: SessionRecord[];
  entries: JournalEntryItem[];
  homeMedia: HomeMediaItem[];
}): TimelineItem[] {
  const homeMediaByDay = new Map<string, HomeMediaItem[]>();
  for (const item of homeMedia) {
    const key = teamDateKey(item.createdAt);
    const list = homeMediaByDay.get(key) ?? [];
    list.push(item);
    homeMediaByDay.set(key, list);
  }

  return [
    ...records.map((record): TimelineItem => ({ kind: "session", at: record.startsAt, record })),
    ...entries
      .filter((entry) => entry.milestone)
      .map((entry): TimelineItem => ({ kind: "milestone", at: journalEntryAt(entry), entry })),
    ...entries
      .filter((entry) => !entry.milestone && !entry.relatedMeeting)
      .map((entry): TimelineItem => ({ kind: "note", at: journalEntryAt(entry), entry })),
    ...[...homeMediaByDay.entries()].map(([dayKey, media]): TimelineItem => ({
      kind: "homeMedia",
      dayKey,
      at: media[0].createdAt,
      media,
    })),
  ].sort((left, right) => right.at.getTime() - left.at.getTime());
}

export type TimelineMonth<T> = { id: string; label: string; items: T[] };

const monthFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TEAM_TIME_ZONE,
  month: "long",
  year: "numeric",
});

export function groupByMonth<T extends { at: Date }>(items: T[]): TimelineMonth<T>[] {
  const months: TimelineMonth<T>[] = [];
  for (const item of items) {
    const id = `m-${teamDateKey(item.at).slice(0, 7)}`;
    const last = months.at(-1);
    if (last?.id === id) {
      last.items.push(item);
    } else {
      months.push({ id, label: monthFormat.format(item.at), items: [item] });
    }
  }
  return months;
}

export function seasonPoints(
  entries: JournalEntryItem[],
  events: { id: string; title: string; dayKey: string }[],
): SeasonPoint[] {
  return [
    ...entries
      .filter((entry) => entry.milestone)
      .map((entry) => ({
        key: `ms-${entry.id}`,
        dayKey: teamDateKey(journalEntryAt(entry)),
        label: entryHeadline(entry),
        kind: "milestone" as const,
      })),
    ...events.map((event) => ({
      key: `ev-${event.id}`,
      dayKey: event.dayKey,
      label: event.title,
      kind: "event" as const,
      eventId: event.id,
    })),
  ];
}

export type JournalStat = { value: string; label: string };

export function journalStats({
  meetings,
  working,
  missions,
  robotUpdates,
  media,
}: {
  meetings: number;
  working: number;
  missions: number;
  robotUpdates: number;
  media: number;
}): JournalStat[] {
  return [
    { value: String(meetings), label: meetings === 1 ? "meeting" : "meetings" },
    { value: `${working} of ${missions}`, label: "missions working" },
    { value: String(robotUpdates), label: robotUpdates === 1 ? "robot update" : "robot updates" },
    { value: String(media), label: "photos and videos" },
  ];
}
