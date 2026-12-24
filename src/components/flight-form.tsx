"use client";

import { useState, type ReactNode } from "react";
import { checkGear, checkRule, formatUsage, mostUrgent } from "@/lib/status";
import type { Flight, Gear } from "@/lib/store";
import { Clouds, Pad } from "./drone";
import { Field, Form, Notes, Select, Submit, type Action } from "./form";
import { Sign } from "./status-tag";

function After({ item, usage, today }: { item: Gear; usage: number; today: string }) {
  const { state } = checkGear({ ...item, usage }, today);
  return (
    <section className="border-t-3 border-current pt-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-2xl wrap-anywhere">{item.name}</h2>
        <Sign state={state} />
      </div>
      <p className="mt-1 text-lg font-bold">{formatUsage(item.type, usage)} in total</p>
      {item.groundedReason && <p>{item.groundedReason}</p>}
      {item.rules.map((rule) => (
        <p key={rule.id} className="wrap-anywhere">
          {rule.title}: {checkRule(rule, usage, today).text}
        </p>
      ))}
    </section>
  );
}

type Props = {
  flight: Flight;
  drone: Gear;
  battery: Gear;
  people: { id: string; name: string }[];
  today: string;
  action: Action;
  label: string;
  title: string;
  intro: string;
  children: ReactNode;
};

/** Logs or edits a flight. The side panel shows what the typed minutes do to the drone and battery. */
export function FlightForm({ flight, drone, battery, people, today, action, label, title, intro, children }: Props) {
  const flying = flight.minutes === null;
  const [typed, setTyped] = useState(flight.minutes ?? 0);
  const minutes = typed > 0 && typed <= 600 ? Math.floor(typed) : 0;
  const usage = drone.usage - (flight.minutes ?? 0) + minutes;
  const { state } = checkGear({ ...drone, usage }, today);
  const next = mostUrgent(drone.rules, usage, today);
  // A pilot who has left the team still owns their old flights.
  const pilots = people.some((p) => p.id === flight.pilotId) ? people : [...people, { id: flight.pilotId, name: flight.pilot }];

  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <div className="gutter py-7 md:py-10">
        <h1 className="text-3xl wrap-anywhere">{title}</h1>
        <p className="mt-3 max-w-[60ch] text-lg">{intro}</p>
        <Form action={action} className="mt-7">
          <input type="hidden" name="id" value={flight.id} />
          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <Field
              name="minutes"
              label="Minutes in the air"
              type="number"
              inputMode="numeric"
              min={1}
              max={600}
              required
              defaultValue={flight.minutes ?? ""}
              onChange={(e) => setTyped(Number(e.target.value))}
            />
            <Field name="site" label="Place" required maxLength={80} autoComplete="off" defaultValue={flight.site ?? ""} />
            <Field name="flownOn" label="Date" type="date" required max={today} defaultValue={flight.flownOn} />
            <Select name="pilotId" label="Pilot" defaultValue={flight.pilotId} options={pilots.map((p) => [p.id, p.name])} />
            <Notes name="notes" label="Notes, if any" className="sm:col-span-2" maxLength={1000} defaultValue={flight.notes} />
          </div>
          <Submit className="btn mt-3 min-h-16 w-full text-lg">{label}</Submit>
        </Form>
        <div className="mt-6">{children}</div>
      </div>

      <div className={`gutter relative order-first grid content-center items-center gap-x-10 gap-y-6 overflow-hidden py-6 lg:order-none lg:py-10 2xl:grid-cols-[1.35fr_1fr] ${flying ? "bg-sky" : "on-tarmac"}`}>
        {flying && <Clouds />}
        <Pad
          state={state}
          used={next && next.used / next.rule.every}
          spin={flying ? "on" : "off"}
          move={flying ? "climb" : undefined}
          className="relative mx-auto w-full max-w-44 lg:max-w-[min(40rem,60dvh)]"
        />
        <div className="relative hidden gap-6 sm:grid sm:grid-cols-2 2xl:grid-cols-1">
          <p className="text-lg sm:col-span-2 2xl:col-span-1">{minutes ? `After these ${minutes} minutes` : "Type the minutes to see what is left after this flight."}</p>
          <After item={drone} usage={usage} today={today} />
          <After item={battery} usage={battery.usage + (flying ? 1 : 0)} today={today} />
        </div>
      </div>
    </div>
  );
}
