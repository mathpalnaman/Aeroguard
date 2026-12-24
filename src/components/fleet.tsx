import Link from "next/link";
import { checkRule, formatUsage, mostUrgent } from "@/lib/status";
import type { Gear } from "@/lib/store";
import { Pad } from "./drone";
import { Sign, UsageBar } from "./status-tag";

/** The apron: every drone on its own stand, readable from across the room. */
export function Fleet({ drones, today, out, landed }: { drones: Gear[]; today: string; out: Map<string, string>; landed?: string }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] overflow-hidden border-t-3 border-white/70">
      {drones.map((drone) => {
        const { state, reasons } = drone.status;
        const next = mostUrgent(drone.rules, drone.usage, today);
        const flight = out.get(drone.id);
        return (
          <li
            key={drone.id}
            className={`stand grid grid-cols-[42%_1fr] items-center gap-4 px-4 py-5 shadow-[0_0_0_1.5px_rgb(255_255_255/.7)] sm:flex sm:flex-col sm:items-stretch sm:px-7 sm:pt-7 sm:pb-8 ${
              flight ? "bg-sky text-ink" : ""
            }`}
          >
            <Pad
              state={state}
              used={next && next.used / next.rule.every}
              spin={flight ? "on" : state === "grounded" ? "off" : "once"}
              move={flight ? "hover-drift" : landed === drone.id ? "touch-down" : undefined}
              className="mx-auto w-full max-w-96"
            />
            <div className="flex min-w-0 flex-1 flex-col items-start">
              <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h2 className="text-2xl wrap-anywhere">
                  <Link href={`/gear/${drone.id}`} className="decoration-sock decoration-4 underline-offset-6 hover:underline">
                    {drone.name}
                  </Link>
                </h2>
                {flight ? <strong className="text-lg">In the air</strong> : <Sign state={state} />}
              </div>
              <div className="mt-2 mb-4 grid gap-0.5 text-base sm:text-lg">
                {reasons.map((reason) => (
                  <p key={reason} className="font-bold wrap-anywhere">
                    {reason}
                  </p>
                ))}
                {!reasons.length && next && <p>{`${next.rule.title}: ${next.text}`}</p>}
                <p className={flight ? "" : "text-chalk"}>{formatUsage("drone", drone.usage)} flown</p>
              </div>
              <Link
                href={flight ? `/fly/${flight}` : state === "grounded" ? `/gear/${drone.id}` : `/fly?drone=${drone.id}`}
                className={`mt-auto w-full ${flight || state === "grounded" ? "btn-plain" : "btn"}`}
              >
                {flight ? "Log this flight" : state === "grounded" ? "See what to fix" : `Fly ${drone.name}`}
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Batteries in a row, with the number that matters biggest. */
export function BatteryRack({ batteries, today }: { batteries: Gear[]; today: string }) {
  return (
    <ul className="grid grid-cols-2 border-t-3 border-l-1 border-ink sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
      {batteries.map((battery) => {
        const { state } = battery.status;
        const next = mostUrgent(battery.rules, battery.usage, today);
        const unit = next?.rule.kind === "date" ? "day" : "cycle";
        return (
          <li key={battery.id} className="border-r-1 border-b-1 border-ink">
            <Link href={`/gear/${battery.id}`} className="group flex h-full flex-col items-start p-4 hover:bg-concrete lg:p-5">
              <h3 className="text-xl wrap-anywhere group-hover:underline">{battery.name}</h3>
              <p className="mt-3 mb-4 flex-1">
                <span className="block font-head text-3xl font-bold">{next ? Math.abs(next.left) : battery.usage}</span>
                {next ? `${unit}${Math.abs(next.left) === 1 ? "" : "s"} ${next.left < 0 ? "over" : "left"}` : "cycles in total"}
                {battery.groundedReason && <strong className="mt-1 block wrap-anywhere">{battery.groundedReason}</strong>}
              </p>
              <Sign state={state} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Every service on every drone and battery, the most pressing first. */
export function ComingUp({ gear, today }: { gear: Gear[]; today: string }) {
  const rules = gear
    .flatMap((item) => item.rules.map((rule) => ({ item, rule, ...checkRule(rule, item.usage, today) })))
    .sort((a, b) => a.left / a.rule.every - b.left / b.rule.every)
    .slice(0, 6);
  if (!rules.length) return <p>No services to watch yet. Open a drone or battery to add one.</p>;
  return (
    <ul className="border-t-3 border-ink">
      {rules.map(({ item, rule, used, state, text }) => (
        <li key={rule.id} className="border-b border-line py-3.5">
          <p className="mb-2 flex flex-wrap justify-between gap-x-4">
            <span className="wrap-anywhere">
              <Link href={`/gear/${item.id}`} className="link">
                {item.name}
              </Link>{" "}
              {rule.title}
            </span>
            <strong>{text}</strong>
          </p>
          <UsageBar used={used} every={rule.every} state={state} />
        </li>
      ))}
    </ul>
  );
}
