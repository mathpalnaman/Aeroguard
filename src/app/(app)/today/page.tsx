import type { Metadata } from "next";
import Link from "next/link";
import { Pad } from "@/components/drone";
import { BatteryRack, ComingUp, Fleet } from "@/components/fleet";
import { LogbookTable } from "@/components/logbook-table";
import { Sign } from "@/components/status-tag";
import { Timeline, timelineStart } from "@/components/timeline";
import { requireUser } from "@/lib/session";
import { listFlights, listGear, listOpenFlights, minutesByDay } from "@/lib/store";

export const metadata: Metadata = { title: "Today" };

const ORDER = { ready: 0, soon: 1, grounded: 2 };
const list = new Intl.ListFormat("en-GB");

export default async function Today({ searchParams }: PageProps<"/today">) {
  const user = await requireUser();
  const { landed } = await searchParams;
  const [gear, open, recent, days] = await Promise.all([
    listGear(user.teamId, user.today),
    listOpenFlights(user.teamId),
    listFlights(user.teamId, 1, 8),
    minutesByDay(user.teamId, timelineStart(user.today)),
  ]);
  const sorted = gear.toSorted((a, b) => ORDER[a.status.state] - ORDER[b.status.state]);
  const drones = sorted.filter((g) => g.type === "drone");
  const batteries = sorted.filter((g) => g.type === "battery");
  const ready = drones.filter((g) => g.status.state !== "grounded");
  const grounded = drones.filter((g) => g.status.state === "grounded");

  if (!drones.length || !batteries.length) {
    const steps = [
      { done: drones.length > 0, text: "Add a drone", type: "drone" },
      { done: batteries.length > 0, text: "Add a battery", type: "battery" },
    ] as const;
    return (
      <div className="on-tarmac flex flex-1 flex-col">
        <div className="gutter py-8 md:py-12">
          <h1 className="text-3xl">Set up your logbook</h1>
          <p className="mt-3 text-lg">One drone and one battery, then you can fly.</p>
        </div>
        <ul className="grid flex-1 border-t-3 border-white/70 md:grid-cols-2">
          {steps.map(({ done, text, type }) => (
            <li key={type} className="flex flex-col items-center justify-center gap-6 px-4 py-8 shadow-[0_0_0_1.5px_rgb(255_255_255/.7)]">
              <Pad type={type} state="ready" className={`w-full max-w-72 md:max-w-md ${done ? "" : "opacity-60"}`} />
              {done ? (
                <Sign state="ready" label={`Your ${type} is in`} />
              ) : (
                <Link href={`/gear/new?type=${type}`} className="btn w-full max-w-sm text-lg">
                  {text}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <>
      <section className="on-tarmac">
        <div className="gutter pt-7 pb-6 md:pt-10 md:pb-8">
          <h1 className="text-3xl wrap-anywhere">
            {ready.length === 0
              ? "No drone can fly"
              : ready.length < 4
                ? `${list.format(ready.map((d) => d.name))} can fly`
                : `${ready.length} of ${drones.length} drones can fly`}
          </h1>
          {grounded.length > 0 && (
            <p className="mt-2 text-lg wrap-anywhere text-chalk">
              {grounded.length < 4 ? list.format(grounded.map((d) => d.name)) : `${grounded.length} drones`} must stay on the ground.
            </p>
          )}
        </div>
        <Fleet drones={drones} today={user.today} out={new Map(open.map((f) => [f.droneId, f.id]))} landed={typeof landed === "string" ? landed : undefined} />
      </section>

      <section className="gutter py-10 md:py-14">
        <h2 className="mb-5 text-2xl">Batteries</h2>
        <BatteryRack batteries={batteries} today={user.today} />
      </section>

      <section className="gutter bg-sky py-10 md:py-14">
        <h2 className="mb-6 text-2xl">Flown in the last 30 days</h2>
        <Timeline drones={drones} days={days} today={user.today} />
      </section>

      <div className="gutter grid gap-x-14 gap-y-12 py-10 md:py-14 xl:grid-cols-[1fr_26rem] 2xl:grid-cols-[1fr_34rem]">
        <section>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 className="text-2xl">Last flights</h2>
            <Link href="/logbook" className="link">
              Open the logbook
            </Link>
          </div>
          {recent.rows.length ? <LogbookTable rows={recent.rows} linked /> : <p className="border-t-3 border-ink py-5 text-lg">No flights yet. Your first one will show up here.</p>}
        </section>
        <section>
          <h2 className="mb-4 text-2xl">Next services</h2>
          <ComingUp gear={gear} today={user.today} />
        </section>
      </div>
    </>
  );
}
