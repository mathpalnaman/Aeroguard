import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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

  return (
    <>
      <div className="gutter flex flex-wrap items-center justify-between gap-4 pt-7 pb-6 md:pt-10">
        <h1 className="text-3xl">Logbook</h1>
        {rows.length > 0 && (
          <a href="/logbook/export" download className="btn">
            Download as CSV
          </a>
        )}
      </div>
      {rows.length ? (
        <>
          {page === 1 && (
            <section className="gutter bg-sky py-8 md:py-10">
              <h2 className="mb-5 text-2xl">The last 30 days</h2>
              <Timeline drones={gear.filter((g) => g.type === "drone")} days={days} today={user.today} />
            </section>
          )}
          <div className="gutter grid gap-x-14 gap-y-12 py-8 md:py-10 xl:grid-cols-[1fr_22rem] 2xl:grid-cols-[1fr_28rem]">
            <div>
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
            <section>
              <h2 className="mb-3 text-2xl">Time by pilot</h2>
              <ul className="border-t-3 border-ink">
                {pilots.map((pilot) => (
                  <li key={pilot.pilotId} className="flex items-baseline justify-between gap-4 border-b border-line py-3">
                    <span className="wrap-anywhere">
                      <strong className="block">{pilot.name}</strong>
                      {pilot.flights} {pilot.flights === 1 ? "flight" : "flights"}
                    </span>
                    <span className="shrink-0 font-head text-xl font-bold">{formatMinutes(pilot.minutes)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      ) : (
        <div className="on-tarmac gutter flex flex-1 flex-col items-start justify-center gap-6 py-10">
          <p className="font-head text-2xl font-bold">{page === 1 ? "No flights yet" : "This page is empty"}</p>
          <Link href={page === 1 ? "/fly" : "/logbook"} className="btn">
            {page === 1 ? "Start a flight" : "Back to the newest flights"}
          </Link>
        </div>
      )}
    </>
  );
}
