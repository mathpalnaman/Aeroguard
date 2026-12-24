import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Blank } from "@/components/blank";
import { LogbookTable } from "@/components/logbook-table";
import { Timeline, timelineStart } from "@/components/timeline";
import { requireUser } from "@/lib/session";
import { formatMinutes } from "@/lib/status";
import { listFlights, listGear, minutesByDay, totalsByPilot } from "@/lib/store";

export const metadata: Metadata = { title: "Logbook" };
const SIZE = 25;

export default async function Logbook({ searchParams }: PageProps<"/logbook">) {
  const user = await requireUser();
  const page = Number((await searchParams).page ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 1_000_000) notFound();
  const [{ rows, pages, totalMinutes, broughtForward }, gear, days, pilots] = await Promise.all([
    listFlights(user.teamId, page, SIZE),
    listGear(user.teamId, user.today),
    minutesByDay(user.teamId, timelineStart(user.today)),
    totalsByPilot(user.teamId),
  ]);
  const pageMinutes = rows.reduce((n, r) => n + (r.minutes ?? 0), 0);

  if (!rows.length) {
    return page === 1 ? (
      <Blank title="No flights yet" text="Every flight you log lands here, and the hours add themselves up.">
        <Link href="/fly" className="btn min-h-16 px-8 text-lg">
          Start a flight
        </Link>
      </Blank>
    ) : (
      <Blank title="This page is empty" text="There are fewer flights than that in your logbook." state="grounded">
        <Link href="/logbook" className="btn min-h-16 px-8 text-lg">
          Back to the newest flights
        </Link>
      </Blank>
    );
  }

  return (
    <>
      <div className="gutter flex flex-wrap items-center justify-between gap-4 pt-7 pb-6 md:pt-10">
        <h1 className="text-3xl">Logbook</h1>
        <a href="/logbook/export" download className="btn">
          Download as CSV
        </a>
      </div>
          {page === 1 && (
            <section className="gutter bg-sky py-8 md:py-10">
              <h2 className="mb-5 text-2xl">The last 30 days</h2>
              <Timeline drones={gear.filter((g) => g.type === "drone")} days={days} today={user.today} />
            </section>
          )}
          <div className="gutter py-8 md:py-10">
            {page === 1 && (
              <section className="mb-10">
                <h2 className="mb-3 text-2xl">Time by pilot</h2>
                <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-x-10 border-t-3 border-ink">
                  {pilots.map((pilot) => (
                    <li key={pilot.pilotId} className="flex items-baseline justify-between gap-4 border-b border-line py-3">
                      <span className="wrap-anywhere">
                        <strong className="block">{pilot.name}</strong>
                        {pilot.flights} {pilot.flights === 1 ? "flight" : "flights"}
                      </span>
                      <span className="shrink-0 font-head text-2xl font-bold">{formatMinutes(pilot.minutes)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
              <LogbookTable
                rows={rows}
                linked
                totals={[
                  ["This page", pageMinutes],
                  ["Earlier pages", broughtForward],
                  [page === 1 ? "Total to date" : "Total up to here", page === 1 ? totalMinutes : pageMinutes + broughtForward],
                ]}
              />
              {pages > 1 && (
                <nav aria-label="Logbook pages" className="mt-6 flex items-center justify-between gap-3">
                  {page > 1 ? <Link href={`/logbook?page=${page - 1}`} className="btn-plain">Newer</Link> : <span />}
                  <strong>
                    Page {page} of {pages}
                  </strong>
                  {page < pages ? <Link href={`/logbook?page=${page + 1}`} className="btn-plain">Earlier</Link> : <span />}
                </nav>
              )}
          </div>
    </>
  );
}
