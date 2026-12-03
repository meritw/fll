import type { Metadata } from "next";

import { JudgingPacketDocument } from "@/components/journal/judging-packet";
import { PrintToolbar } from "@/components/journal/print-toolbar";
import { listStudents } from "@/lib/accounts";
import { listJournalEntries, listSeasonEvents } from "@/lib/journal";
import { buildJudgingPacket } from "@/lib/judging-packet";
import { readPlanSnapshot } from "@/lib/match-plan/server";
import { countMedia, listOrphanHomeMedia } from "@/lib/media";
import { listSessionRecords, todayKey } from "@/lib/meetings";
import { countStatusEvents, listMissionBoard } from "@/lib/missions-board";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Judging packet",
};

export default async function JudgingPacketPage() {
  await requireUser();
  const [records, entries, board, students, seasonEvents, robotCount, mediaCount, homeMedia, plan] =
    await Promise.all([
      listSessionRecords(),
      listJournalEntries(),
      listMissionBoard(),
      listStudents(),
      listSeasonEvents(),
      countStatusEvents(),
      countMedia(),
      listOrphanHomeMedia(),
      readPlanSnapshot(),
    ]);
  const packet = buildJudgingPacket({
    today: todayKey(),
    records,
    entries,
    homeMedia,
    seasonEvents,
    board,
    students,
    robotCount,
    mediaCount,
    plan,
  });

  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-6 print:p-0">
      <PrintToolbar />
      <JudgingPacketDocument packet={packet} />
    </main>
  );
}
