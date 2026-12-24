import Link from "next/link";
import { DemoButton } from "@/components/demo-button";
import { Windsock } from "@/components/drone";
import { LogbookTable, type Row } from "@/components/logbook-table";
import { PreflightDemo } from "@/components/preflight";
import { Timeline } from "@/components/timeline";
import { TryIt } from "@/components/try-it";
import { Wordmark } from "@/components/wordmark";
import { addDays } from "@/lib/status";

const TODAY = "2026-06-12";
const ROWS: Row[] = [
  { id: "1", flownOn: "2026-06-12", site: "Mill Lane quarry", drone: "Kestrel", battery: "Kestrel A", pilot: "Asha", minutes: 22, notes: "Stockpile survey, 80 m grid" },
  { id: "2", flownOn: "2026-06-12", site: "Mill Lane quarry", drone: "Kestrel", battery: "Kestrel B", pilot: "Sam", minutes: 19, notes: "" },
  { id: "3", flownOn: "2026-06-11", site: "Rao farm, lower field", drone: "Heron", battery: "Heron A", pilot: "Tomas", minutes: 14, notes: "Wheat, second pass" },
  { id: "4", flownOn: "2026-06-09", site: "School roof, block C", drone: "Wren", battery: "Wren A", pilot: "Asha", minutes: 11, notes: "Two cracked tiles by the gutter" },
];
const PAGE = ROWS.reduce((n, row) => n + (row.minutes ?? 0), 0);
// Days before TODAY and minutes flown, made up for this page.
const FLOWN: Record<string, [number, number][]> = {
  Kestrel: [[0, 41], [2, 18], [6, 22], [9, 44], [10, 19], [14, 25], [16, 38], [20, 17], [23, 40], [27, 21]],
  Heron: [[1, 14], [4, 33], [5, 28], [8, 41], [12, 30], [13, 26], [19, 35], [22, 14], [28, 24]],
  Wren: [[3, 11], [7, 23], [11, 16], [15, 12], [21, 26], [25, 14]],
};
const DAYS = Object.entries(FLOWN).flatMap(([droneId, days]) =>
  days.map(([ago, minutes]) => ({ droneId, flownOn: addDays(TODAY, -ago), minutes, flights: 1 })),
);

export default function Landing() {
  return (
    <>
      <main>
        <section className="grid lg:min-h-dvh lg:grid-cols-2">
          <div className="gutter relative flex flex-col overflow-hidden bg-sky pt-3 pb-10 lg:pt-5 lg:pb-14">
            <header className="flex items-center justify-between gap-4">
              <Wordmark />
              <Link href="/login" className="link inline-flex min-h-12 items-center text-lg">
                Log in
              </Link>
            </header>
            <Windsock className="pointer-events-none absolute right-4 bottom-0 hidden h-[19dvh] text-tarmac lg:block" />
            <div className="relative my-auto pt-8 lg:pt-6">
              <h1 className="text-4xl">Know which drone can fly</h1>
              <p className="mt-5 max-w-[42ch] text-lg">
                Rotorlog is a flight logbook for small drone teams. Do the checks, log the flight, and see what needs a service and what must stay on the ground.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <DemoButton className="btn min-h-16 w-full px-8 text-lg" />
                <Link href="/signup" className="btn-plain min-h-16 px-7 text-lg">
                  Start your own logbook
                </Link>
              </div>
            </div>
          </div>
          <div className="on-tarmac gutter flex items-center overflow-hidden py-10">
            <TryIt />
          </div>
        </section>

        <section className="gutter py-14 md:py-20">
          <div className="mb-9 grid items-end gap-x-14 gap-y-4 lg:grid-cols-[1.4fr_1fr]">
            <h2 className="text-3xl">The logbook adds itself up</h2>
            <p className="max-w-[60ch] text-lg">
              Each flight adds its minutes to the drone and one cycle to the battery. Fix a mistake and every total follows. Download it all as a CSV whenever you like.
            </p>
          </div>
          <LogbookTable
            rows={ROWS}
            totals={[
              ["This page", PAGE],
              ["Earlier pages", 4214],
              ["Total to date", PAGE + 4214],
            ]}
          />
          <p className="mt-4 text-soft">Made-up flights, shown in the same table and chart the app uses.</p>
        </section>

        <section className="gutter bg-sky py-10 md:py-14">
          <h2 className="mb-6 text-2xl">Thirty days at a glance</h2>
          <Timeline drones={Object.keys(FLOWN).map((name) => ({ id: name, name }))} days={DAYS} today={TODAY} />
        </section>

        <PreflightDemo />

        <section className="gutter bg-sock py-14 md:py-24">
          <h2 className="text-4xl">Look around a sample team</h2>
          <div className="mt-7 grid items-end gap-x-14 gap-y-7 lg:grid-cols-[1fr_auto]">
            <p className="max-w-[60ch] text-lg">The sample team has four drones, six batteries and two months of made-up flights. No email needed, and nobody else sees your copy.</p>
            <DemoButton className="btn min-h-16 w-full bg-ink px-10 text-lg text-white hover:bg-tarmac" />
          </div>
        </section>
      </main>
      <footer className="gutter bg-deep py-7 text-white">
        <p>Rotorlog keeps records. It does not know the flying rules where you are, so check those yourself.</p>
      </footer>
    </>
  );
}
