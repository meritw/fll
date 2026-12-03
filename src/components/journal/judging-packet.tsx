import Image from "next/image";
import { cn } from "cn";

import { mediaThumbSrc } from "@/components/journal/media-thumb";
import { entryDetail, entryHeadline, type JournalEntryItem } from "@/lib/journal";
import { splitMedia, type JudgingPacket } from "@/lib/judging-packet";
import type { TimelineItem } from "@/lib/journal-timeline";
import type { HomeMediaItem } from "@/lib/media";
import { sessionHeadline, sessionLabel, type SessionRecord } from "@/lib/meetings";
import { MISSION_STATUS_LABELS, missionCode, type MissionStatus } from "@/lib/mission-status";
import { MAT_HEIGHT, MAT_SRC, MAT_WIDTH, MISSION_PIN_EXTRAS, MISSION_PINS } from "@/lib/match-plan/pins";
import { MATCH_SEC, SLOTS, type HomeBase } from "@/lib/match-plan/plan";
import {
  formatMatchClock,
  SLOT_LABELS,
  swapChange,
  type Budget,
  type RunView,
  type ToolChangeView,
} from "@/lib/match-plan/view";
import { formatTeamStamp, parseTeamDateKey, TEAM_TIME_ZONE, zonedDateTime } from "@/lib/timezone";

const PAGE_CSS = `@page { size: letter; margin: 0.5in; }
@media print {
  html.dark { color-scheme: light; }
  html, body { background: white; }
  /* Prefer breaks between units; keep photos/notes/runs intact when they fit. */
  p, li, dd, block, figcaption, td, th {
    orphans: 3;
    widows: 3;
  }
  h1, h2, h3, h4, h5 {
    break-after: avoid;
    page-break-after: avoid;
  }
  img, svg, video, canvas, figure, table, thead, tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .jp-keep {
    break-inside: avoid;
    page-break-inside: avoid;
    -webkit-column-break-inside: avoid;
  }
  .jp-keep-after {
    break-after: avoid;
    page-break-after: avoid;
  }
  .jp-flow {
    display: block !important;
  }
  .jp-flow > * + * {
    margin-top: 0.4rem;
  }
}`;

const PAPER_STATUS_CLASSES: Record<MissionStatus, string> = {
  none: "bg-[#e6ecf4] text-[#4a5a70]",
  trying: "bg-[#a9c8f5] text-[#0b2a5b]",
  some: "bg-[#2f6fe4] text-white",
  every: "bg-[#0b3d91] text-white",
};

const HOME_CLASSES: Record<HomeBase, string> = {
  RED: "text-red-700",
  BLUE: "text-blue-700",
};

const longDate = new Intl.DateTimeFormat("en-US", {
  timeZone: TEAM_TIME_ZONE,
  month: "long",
  day: "numeric",
  year: "numeric",
});

const shortDate = new Intl.DateTimeFormat("en-US", {
  timeZone: TEAM_TIME_ZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
});

const entryDate = new Intl.DateTimeFormat("en-US", {
  timeZone: TEAM_TIME_ZONE,
  weekday: "long",
  month: "long",
  day: "numeric",
});

function formatDay(dayKey: string, format: Intl.DateTimeFormat) {
  const parts = parseTeamDateKey(dayKey);
  return parts ? format.format(zonedDateTime(parts.year, parts.month, parts.day, 12, 0)) : dayKey;
}

function plural(count: number, one: string) {
  return `${count} ${count === 1 ? one : `${one}s`}`;
}

export function JudgingPacketDocument({ packet }: { packet: JudgingPacket }) {
  return (
    <article
      className="mx-auto w-full max-w-[8.5in] bg-white px-5 py-6 text-[11pt] leading-snug text-neutral-900 shadow-sm sm:p-[0.5in] print:max-w-none print:p-0 print:shadow-none"
      style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
    >
      <style>{PAGE_CSS}</style>
      <PacketHeader season={packet.season} today={packet.today} />
      <MissionsSection missions={packet.missions} />
      <AttendanceSection attendance={packet.attendance} />
      <TimelineSection months={packet.months} students={packet.students} />
      <MatchPlanSection plan={packet.plan} />
      <Section title="About this journal" className="jp-keep">
        <p>
          Rolling Sparks coaches built a website for the team to coordinate its work through the season. Each
          team member and parent had their own login and added content during team meetings and throughout the
          season. This journal is an export of that website&apos;s content.
        </p>
      </Section>
    </article>
  );
}

function Section({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("mt-8 flex flex-col gap-3 jp-flow", className)}>
      <h2 className="border-b-2 border-neutral-900 pb-1 text-[15pt] font-bold">{title}</h2>
      {children}
    </section>
  );
}

function StatusPill({ status }: { status: MissionStatus }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-px text-[8.5pt] font-semibold",
        PAPER_STATUS_CLASSES[status],
      )}
    >
      {MISSION_STATUS_LABELS[status]}
    </span>
  );
}

function PacketHeader({ season, today }: { season: JudgingPacket["season"]; today: string }) {
  return (
    <header className="flex flex-col gap-3">
      <p className="font-mono text-[9pt] tracking-[0.08em] text-neutral-600 uppercase">
        Rolling Sparks · FIRST LEGO League Challenge Team 55900 · 2026–27 season
      </p>
      <div className="flex flex-col gap-1">
        <h1 className="text-[22pt] leading-tight font-bold">Season journal and match plan</h1>
        <p className="text-neutral-600">Printed {formatDay(today, longDate)}</p>
      </div>
      <p className="text-[12pt] font-semibold">{season.summary}</p>
      <dl className="grid grid-cols-2 gap-3 border-y border-neutral-300 py-3 sm:grid-cols-4">
        {season.stats.map((stat) => (
          <div key={stat.label} className="flex flex-col-reverse">
            <dt className="text-[9.5pt] text-neutral-600">{stat.label}</dt>
            <dd className="text-[18pt] leading-tight font-bold">{stat.value}</dd>
          </div>
        ))}
      </dl>
      {season.dates.length > 0 ? (
        <div className="flex flex-col gap-1">
          <h2 className="text-[12pt] font-semibold">Season dates</h2>
          <ul className="flex flex-col">
            {season.dates.map((point) => (
              <li key={point.key} className="flex gap-3 border-b border-neutral-200 py-0.5 jp-keep">
                <span className="w-28 shrink-0 text-neutral-600 tabular-nums">
                  {formatDay(point.dayKey, shortDate)}
                </span>
                <span
                  className={cn(
                    "w-20 shrink-0 pt-0.5 font-mono text-[8.5pt] uppercase",
                    point.kind === "milestone" ? "font-semibold text-[#0b2a5b]" : "text-neutral-600",
                  )}
                >
                  {point.kind === "milestone" ? "Milestone" : "Event"}
                </span>
                <span className="min-w-0 flex-1">{point.label}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </header>
  );
}

function MissionsSection({ missions }: { missions: JudgingPacket["missions"] }) {
  return (
    <Section title="Mission progress">
      <ul className="gap-x-6 sm:columns-2">
        {missions.map((mission) => (
          <li
            key={mission.number}
            className="flex items-center gap-2 border-b border-neutral-200 py-1 jp-keep"
          >
            <span className="w-8 shrink-0 font-mono text-[9pt] text-neutral-600">{missionCode(mission.number)}</span>
            <span className="min-w-0 flex-1">{mission.name}</span>
            <StatusPill status={mission.status} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function AttendanceSection({ attendance }: { attendance: JudgingPacket["attendance"] }) {
  const meetings = attendance[0]?.of ?? 0;
  return (
    <Section title="Attendance">
      {meetings === 0 ? (
        <p className="text-neutral-600">No attendance taken yet.</p>
      ) : (
        <ul className="gap-x-6 sm:columns-2">
          {attendance.map((person) => (
            <li
              key={person.id}
              className="flex justify-between gap-2 border-b border-neutral-200 py-1 jp-keep"
            >
              <span className="min-w-0 truncate">{person.name}</span>
              <span className="shrink-0 text-neutral-600 tabular-nums">
                here {person.here} of {plural(person.of, "meeting")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function TimelineSection({
  months,
  students,
}: {
  months: JudgingPacket["months"];
  students: JudgingPacket["students"];
}) {
  return (
    <Section title="Timeline" className="break-before-page print:mt-0">
      {months.length === 0 ? <p className="text-neutral-600">Nothing in the journal yet.</p> : null}
      {months.map((month) => (
        <div key={month.id} className="flex flex-col gap-3 jp-flow">
          <h3 className="mt-2 font-mono text-[10pt] font-semibold tracking-[0.1em] text-neutral-600 uppercase">
            {month.label}
          </h3>
          <ol className="flex flex-col gap-4 jp-flow">
            {month.items.map((item) => (
              <li key={itemKey(item)}>
                <TimelineEntry item={item} students={students} />
              </li>
            ))}
          </ol>
        </div>
      ))}
    </Section>
  );
}

function itemKey(item: TimelineItem) {
  switch (item.kind) {
    case "session":
      return item.record.id;
    case "milestone":
      return `ms-${item.entry.id}`;
    case "note":
      return `note-${item.entry.id}`;
    case "homeMedia":
      return `home-media-${item.dayKey}`;
  }
}

function TimelineEntry({ item, students }: { item: TimelineItem; students: JudgingPacket["students"] }) {
  switch (item.kind) {
    case "session":
      return <SessionEntry record={item.record} students={students} />;
    case "milestone":
      return <MilestoneEntry entry={item.entry} at={item.at} />;
    case "note":
      return <NoteEntry entry={item.entry} at={item.at} />;
    case "homeMedia":
      return <HomeMediaEntry media={item.media} at={item.at} />;
  }
}

function EntryShell({
  at,
  kind,
  milestone,
  children,
}: {
  at: Date;
  kind: string;
  milestone?: boolean;
  children: React.ReactNode;
}) {
  return (
    <article
      className={cn(
        "flex flex-col gap-1.5 border-l-4 pl-3 jp-flow",
        milestone ? "border-[#0b2a5b] bg-[#eef4fd] py-2 pr-3" : "border-neutral-300 py-0.5",
      )}
    >
      <p className="text-[9.5pt] text-neutral-600 jp-keep jp-keep-after">
        <span className="font-semibold text-neutral-900">{entryDate.format(at)}</span> ·{" "}
        <span className={cn(milestone && "font-semibold tracking-[0.06em] text-[#0b2a5b] uppercase")}>{kind}</span>
      </p>
      {children}
    </article>
  );
}

function NoteGroup({
  heading,
  items,
}: {
  heading: string;
  items: { id: string; title?: string | null; body: string; authorName: string }[];
}) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 jp-flow">
      <h5 className="text-[9.5pt] font-semibold tracking-[0.06em] text-neutral-600 uppercase">{heading}</h5>
      <ul className="flex flex-col gap-1.5 jp-flow">
        {items.map((item) => (
          <li key={item.id} className="jp-keep">
            {item.title ? <p className="font-semibold">{item.title}</p> : null}
            <p>
              <span className="whitespace-pre-wrap">{item.body}</span>{" "}
              <span className="text-neutral-600">({item.authorName})</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EntryMedia({ media }: { media: readonly { id: string; contentType: string; caption: string | null }[] }) {
  const { photos, videos } = splitMedia(media);
  const videoCaptions = videos.flatMap((video) => (video.caption ? [`“${video.caption}”`] : []));
  return (
    <>
      {photos.length > 0 ? (
        <div className="grid grid-cols-4 gap-2">
          {photos.map((photo) => (
            <figure key={photo.id} className="flex flex-col gap-1 jp-keep">
              <div className="relative aspect-[4/3] overflow-hidden rounded-md border border-neutral-300 bg-neutral-100">
                <Image
                  src={mediaThumbSrc(photo.id)}
                  alt={photo.caption ?? "Team photo"}
                  fill
                  unoptimized
                  loading="eager"
                  className="object-cover"
                />
              </div>
              {photo.caption ? <figcaption className="text-[9pt] text-neutral-600">{photo.caption}</figcaption> : null}
            </figure>
          ))}
        </div>
      ) : null}
      {videos.length > 0 ? (
        <p className="text-[9.5pt] text-neutral-600 jp-keep">
          <span className="font-semibold">{plural(videos.length, "video")}</span>
          {videoCaptions.length > 0 ? `: ${videoCaptions.join(" · ")}` : null}
        </p>
      ) : null}
    </>
  );
}

function SessionEntry({ record, students }: { record: SessionRecord; students: JudgingPacket["students"] }) {
  const label = sessionLabel(record);
  const headline = sessionHeadline(record);
  const presentIds = new Set(record.attendees.map((person) => person.id));
  const away = students.filter((person) => !presentIds.has(person.id));
  return (
    <EntryShell at={record.startsAt} kind="Meeting">
      <h4 className="text-[12.5pt] leading-snug font-bold jp-keep">
        {headline === label ? label : `${label} · ${headline}`}
      </h4>
      {record.attendees.length > 0 ? (
        <p className="jp-keep">
          <span className="font-semibold">
            Here, {record.attendees.length} of {students.length || record.attendees.length}:
          </span>{" "}
          {record.attendees.map((person) => person.name).join(", ")}
          {away.length > 0 ? (
            <>
              {" "}
              · <span className="font-semibold">Away:</span> {away.map((person) => person.name).join(", ")}
            </>
          ) : null}
        </p>
      ) : null}
      <NoteGroup heading="Today's progress" items={record.progress} />
      <NoteGroup heading="Lessons learned" items={record.lessons} />
      <NoteGroup heading="Next time" items={record.actions} />
      <NoteGroup heading="Other notes" items={record.otherNotes} />
      {record.robot.length > 0 ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 jp-keep">
          <span className="font-semibold">Robot update:</span>
          {record.robot.map((item) => (
            <span key={item.missionId} className="inline-flex items-center gap-1">
              <span className="font-mono text-[9pt] text-neutral-600">{missionCode(item.missionNumber)}</span>
              <StatusPill status={item.status} />
            </span>
          ))}
        </p>
      ) : null}
      {record.missionNotes.length > 0 ? (
        <ul className="flex flex-col gap-1 jp-flow">
          {record.missionNotes.map((note) => (
            <li key={note.id} className="jp-keep">
              <span className="font-semibold">
                {missionCode(note.missionNumber)} {note.missionName}:
              </span>{" "}
              <span className="whitespace-pre-wrap">{note.body}</span>{" "}
              <span className="text-neutral-600">({note.authorName})</span>
            </li>
          ))}
        </ul>
      ) : null}
      <EntryMedia media={record.media} />
    </EntryShell>
  );
}

function MilestoneEntry({ entry, at }: { entry: JournalEntryItem; at: Date }) {
  const session = entry.relatedMeeting?.sessionNumber;
  const rest = entryDetail(entry);
  return (
    <EntryShell at={at} kind={session != null ? `Milestone · Session ${session}` : "Milestone"} milestone>
      <h4 className="text-[12.5pt] leading-snug font-bold jp-keep">{entryHeadline(entry)}</h4>
      {rest ? <p className="whitespace-pre-wrap jp-keep">{rest}</p> : null}
      <p className="text-[9.5pt] text-neutral-600">{entry.authorName}</p>
      <EntryMedia media={entry.media} />
    </EntryShell>
  );
}

function NoteEntry({ entry, at }: { entry: JournalEntryItem; at: Date }) {
  return (
    <EntryShell at={at} kind={`${entry.fromHome ? "Note from home" : "Note"} · ${entry.authorName}`}>
      {entry.title ? <h4 className="text-[12pt] font-semibold jp-keep">{entry.title}</h4> : null}
      <p className="whitespace-pre-wrap jp-keep">{entry.body}</p>
      <EntryMedia media={entry.media} />
    </EntryShell>
  );
}

function HomeMediaEntry({ media, at }: { media: HomeMediaItem[]; at: Date }) {
  const uploaders = [...new Set(media.map((item) => item.uploaderName))];
  return (
    <EntryShell at={at} kind={`From home · ${uploaders.join(", ")}`}>
      <EntryMedia media={media} />
    </EntryShell>
  );
}

function MatchPlanSection({ plan }: { plan: JudgingPacket["plan"] }) {
  const { steps, totals } = plan.view;
  return (
    <Section title="Match plan" className="break-before-page print:mt-0">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 jp-keep">
        <p>
          <span className="text-[18pt] font-bold tabular-nums">{totals.points}</span>{" "}
          <span className="font-semibold text-neutral-600">pts</span>
        </p>
        <TimeUsed label="Best" budget={totals.best} />
        <TimeUsed label="Worst" budget={totals.worst} />
      </div>
      {plan.updatedAt ? (
        <p className="text-neutral-600 jp-keep">
          Plan last changed {formatTeamStamp(plan.updatedAt)}
          {plan.updatedByName ? ` by ${plan.updatedByName}` : ""}
        </p>
      ) : null}
      {steps.length === 0 ? <p className="text-neutral-600">No runs planned yet.</p> : null}
      <ol className="flex flex-col gap-3 jp-flow">
        {steps.map((step) => (
          <li key={step.kind === "run" ? step.run.id : `change-${step.runId}`} className="jp-keep">
            {step.kind === "run" ? <RunStep view={step} /> : <ToolChangeStep view={step} />}
          </li>
        ))}
      </ol>
    </Section>
  );
}

function TimeUsed({ label, budget }: { label: string; budget: Budget }) {
  return (
    <p className={cn("tabular-nums", budget.over ? "text-red-700" : "text-neutral-700")}>
      {label} <span className="font-mono font-bold">{formatMatchClock(budget.sec)}</span> of{" "}
      {formatMatchClock(MATCH_SEC)} ·{" "}
      <span className="font-semibold">
        {formatMatchClock(Math.abs(budget.leftSec))} {budget.over ? "over" : "left"}
      </span>
    </p>
  );
}

function Home({ home }: { home: HomeBase }) {
  return <span className={cn("font-bold", HOME_CLASSES[home])}>{home}</span>;
}

function RunStep({ view }: { view: RunView }) {
  const { run, number, color, points, missions } = view;
  const named = SLOTS.filter((slot) => run.loadout[slot]);
  return (
    <article className="grid gap-4 border-l-8 py-1 pl-3 sm:grid-cols-[1fr_2.6in]" style={{ borderLeftColor: color }}>
      <div className="flex min-w-0 flex-col gap-1.5 jp-flow">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-[13pt] font-bold">{run.launcher ? `Run ${number} · ${run.launcher}` : `Run ${number}`}</h3>
          <span className="shrink-0 font-bold tabular-nums">{points} pts</span>
        </div>
        <p className="text-neutral-700">
          <Home home={run.start} /> → <Home home={run.end} /> ·{" "}
          <span className="tabular-nums">
            {run.time.bestSec}–{run.time.worstSec} s
          </span>
        </p>
        <p>
          {named.length > 0 ? (
            named.map((slot, index) => (
              <span key={slot}>
                {index > 0 ? " · " : null}
                <span className="font-semibold">{SLOT_LABELS[slot]}:</span> {run.loadout[slot]}
              </span>
            ))
          ) : (
            <span className="text-neutral-600">No tools named</span>
          )}
        </p>
        {missions.length === 0 ? (
          <p className="text-neutral-600">No missions yet</p>
        ) : (
          <table className="w-full table-fixed text-left">
            <colgroup>
              <col className="w-10" />
              <col />
              <col className="w-[38%]" />
              <col className="w-10" />
            </colgroup>
            <thead>
              <tr className="text-[9pt] text-neutral-600">
                <th className="pr-2 font-normal">
                  <span className="sr-only">Code</span>
                </th>
                <th className="pr-2 font-normal">Mission</th>
                <th className="pr-2 font-normal">Tool</th>
                <th className="text-right font-normal">Pts</th>
              </tr>
            </thead>
            <tbody>
              {missions.map(({ mission, codeLabel, name, attachment }) => (
                <tr key={mission.id} className="border-t border-neutral-200 align-top">
                  <td className="py-1 pr-2 font-mono text-[9pt] text-neutral-600">{codeLabel}</td>
                  <td className="py-1 pr-2">
                    <span className="font-semibold">{name}</span>
                    {mission.notes ? <p className="whitespace-pre-wrap text-neutral-600">{mission.notes}</p> : null}
                  </td>
                  <td className="py-1 pr-2 text-neutral-700">
                    {attachment
                      ? `${SLOT_LABELS[attachment.slot]}: ${attachment.name || "not named"}`
                      : "No tool"}
                  </td>
                  <td className="py-1 text-right font-semibold tabular-nums">{mission.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <RunMat view={view} />
    </article>
  );
}

function RunMat({ view }: { view: RunView }) {
  const { run, color, number } = view;
  const pins = [...new Set(run.missions.map((mission) => mission.code))].flatMap((code) =>
    [MISSION_PINS[code], ...(MISSION_PIN_EXTRAS[code] ?? [])].filter(Boolean),
  );
  const points = run.path.map((point) => `${point.x},${point.y}`).join(" ");
  return (
    <figure className="flex flex-col gap-1 jp-keep">
      <div
        className="relative overflow-hidden rounded-md border border-neutral-300"
        style={{ aspectRatio: `${MAT_WIDTH} / ${MAT_HEIGHT}` }}
      >
        <Image src={MAT_SRC} alt={`BioGlow mat for Run ${number}`} fill sizes="260px" loading="eager" />
        {pins.map((point) => (
          <span
            key={`${point.x}-${point.y}`}
            aria-hidden
            className="absolute aspect-square w-[6%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 outline-1 outline-white"
            style={{ left: `${point.x}%`, top: `${point.y}%`, borderColor: color }}
          />
        ))}
        {run.path.length > 0 ? (
          <svg
            aria-hidden
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full"
          >
            <polyline
              points={points}
              fill="none"
              stroke="white"
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <polyline
              points={points}
              fill="none"
              stroke={color}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : null}
      </div>
      {run.path.length === 0 ? <figcaption className="text-[9pt] text-neutral-600">No path drawn</figcaption> : null}
    </figure>
  );
}

function ToolChangeStep({ view }: { view: ToolChangeView }) {
  const { toolChange, swaps, move } = view;
  return (
    <article className="flex flex-col gap-0.5 rounded-md border-2 border-dashed border-neutral-300 px-3 py-2 jp-keep">
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">Tool change</span>
        <span className="text-neutral-600 tabular-nums">
          {toolChange.time.bestSec}–{toolChange.time.worstSec} s
        </span>
      </p>
      {swaps.length === 0 ? <p className="text-neutral-600">Same tools</p> : null}
      {swaps.map((swap) => (
        <p key={swap.slot}>
          <span className="font-semibold">{SLOT_LABELS[swap.slot]}:</span> {swapChange(swap)}
        </p>
      ))}
      {move ? (
        <p className="font-semibold">
          Carry to <Home home={move.to} />
        </p>
      ) : null}
      {toolChange.note ? <p className="text-neutral-600">{toolChange.note}</p> : null}
    </article>
  );
}
