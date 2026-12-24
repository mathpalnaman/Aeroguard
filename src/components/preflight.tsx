"use client";

import { useState, type ReactNode } from "react";
import { startFlightAction } from "@/app/actions";
import { CHECKS } from "@/lib/preflight";
import { mostUrgent } from "@/lib/status";
import type { Gear } from "@/lib/store";
import { Pad, Windsock, type Parts } from "./drone";
import { Form, Notes, Submit } from "./form";
import { Icon } from "./icons";
import { Sign } from "./status-tag";

type Answers = Record<string, "ok" | "bad">;

const PARTS = [
  ["drone", "The drone"],
  ["battery", "The battery"],
  ["place", "The place"],
] as const;

const choice =
  "flex min-h-14 flex-1 items-center justify-center gap-1.5 border-2 px-4 font-bold transition-colors duration-150 sm:min-w-28 sm:flex-none has-focus-visible:z-1 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ready";

function CheckRows({ answers, onAnswer }: { answers: Answers; onAnswer: (id: string, answer: "ok" | "bad") => void }) {
  return (
    <div className="grid gap-y-8">
      {PARTS.map(([about, title]) => (
        <section key={about}>
          <h3 className="border-b-3 border-ink pb-1.5 text-xl">{title}</h3>
          {CHECKS.filter((c) => c.about === about).map(({ id, label }) => (
            <fieldset key={id} className="border-b border-line py-3 sm:flex sm:items-center sm:justify-between sm:gap-6">
              <legend className="float-left mb-2.5 w-full sm:mb-0 sm:w-auto sm:flex-1">{label}</legend>
              <div className="clear-left flex shrink-0">
                <label className={`${choice} rounded-l-sm ${answers[id] === "ok" ? "border-ready bg-ready text-white" : "border-ink bg-white hover:bg-haze"}`}>
                  <input type="radio" name={`checks.${id}`} value="ok" required checked={answers[id] === "ok"} className="sr-only" onChange={() => onAnswer(id, "ok")} />
                  {answers[id] === "ok" && (
                    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path className="paint" pathLength={1} d="m4.5 12.5 5 5 10-11" />
                    </svg>
                  )}
                  OK
                </label>
                <label className={`${choice} -ml-0.5 rounded-r-sm ${answers[id] === "bad" ? "border-grounded bg-grounded text-white" : "border-ink bg-white hover:bg-haze"}`}>
                  <input type="radio" name={`checks.${id}`} value="problem" checked={answers[id] === "bad"} className="sr-only" onChange={() => onAnswer(id, "bad")} />
                  Problem
                </label>
              </div>
            </fieldset>
          ))}
        </section>
      ))}
    </div>
  );
}

/** The drone builds itself as checks pass: blades turn solid, motors spin them, the ring is painted, the windsock fills. */
function PreflightPad({ answers, name, used }: { answers: Answers; name?: string; used?: number }) {
  const parts: Parts = Object.fromEntries(CHECKS.map((c) => [c.id, answers[c.id] ?? "todo"]));
  const done = Object.keys(answers).length;
  const bad = Object.values(answers).includes("bad");
  const allOk = done === CHECKS.length && !bad;
  return (
    <div className="relative flex h-full items-center gap-4 overflow-hidden p-4 lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:justify-center lg:gap-8 lg:p-10">
      <div className="h-full min-h-0 w-1/2 lg:h-auto lg:w-full lg:max-w-[min(36rem,58dvh)]">
        <Pad
          state="ready"
          used={used}
          parts={parts}
          spin={answers.props === "ok" && answers.motors === "ok" ? "on" : "off"}
          move={allOk ? "hover-drift" : undefined}
          className="h-full w-full"
        />
      </div>
      <Windsock state={parts.weather} className="absolute top-3 right-4 w-16 lg:top-6 lg:right-8 lg:w-36" />
      <div className="flex flex-1 flex-col items-start gap-1.5 lg:flex-none lg:items-center lg:gap-3">
        {name && <p className="font-head text-xl font-bold wrap-anywhere lg:text-2xl">{name}</p>}
        <div aria-live="polite">
          {bad ? (
            <Sign state="grounded" label="Do not take off" />
          ) : allOk ? (
            <Sign state="ready" label="Ready to fly" />
          ) : (
            <p className="font-bold lg:text-lg">
              {done} of {CHECKS.length} checked
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function PreflightDemo() {
  const [answers, setAnswers] = useState<Answers>({ props: "ok", motors: "ok", frame: "ok" });
  return (
    <section className="grid lg:grid-cols-2">
      <div className="on-tarmac sticky top-0 z-1 h-48 lg:static lg:h-auto">
        <PreflightPad answers={answers} name="Kestrel" />
      </div>
      <div className="gutter py-10 lg:py-20">
        <h2 className="text-3xl">No checks, no take-off</h2>
        <p className="mt-4 mb-8 max-w-[60ch] text-lg">
          Tap through the card and watch the drone. A problem grounds that drone or battery for the whole team until someone writes down the fix.
        </p>
        <CheckRows answers={answers} onAnswer={(id, answer) => setAnswers((a) => ({ ...a, [id]: answer }))} />
      </div>
    </section>
  );
}

function Pick({ legend, name, gear, value, onPick }: { legend: string; name: string; gear: Gear[]; value: string; onPick: (id: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-3 font-head text-2xl font-bold">{legend}</legend>
      <div className="grid gap-2.5">
        {gear.map((item) => {
          const grounded = item.status.state === "grounded";
          return (
            <label
              key={item.id}
              className={`flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 rounded-sm border-2 px-4 py-3 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ready ${
                grounded ? "cursor-not-allowed border-line bg-concrete" : "border-ink bg-white hover:bg-haze has-checked:bg-tarmac has-checked:text-white"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={item.id}
                required
                disabled={grounded}
                checked={value === item.id}
                onChange={() => onPick(item.id)}
                className="size-6 accent-sock outline-none"
              />
              <span className="min-w-0 flex-1 font-head text-xl font-bold wrap-anywhere">{item.name}</span>
              <Sign state={item.status.state} />
              {item.status.reasons.length > 0 && <span className="w-full pl-9 wrap-anywhere">{item.status.reasons.join(". ")}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function PreflightForm({ drones, batteries, droneId, today, children }: { drones: Gear[]; batteries: Gear[]; droneId?: string; today: string; children: ReactNode }) {
  // Picks for the pilot only when there is nothing to choose, so a flight never lands on the wrong drone.
  const only = (gear: Gear[]) => {
    const fit = gear.filter((g) => g.status.state !== "grounded");
    return fit.length === 1 ? fit[0].id : "";
  };
  const [pickedDrone, setDrone] = useState(droneId ?? only(drones));
  const [pickedBattery, setBattery] = useState(only(batteries));
  const [answers, setAnswers] = useState<Answers>({});
  const drone = drones.find((d) => d.id === pickedDrone);
  const battery = batteries.find((b) => b.id === pickedBattery);
  const next = drone && mostUrgent(drone.rules, drone.usage, today);

  const problems = CHECKS.filter((c) => answers[c.id] === "bad");
  const grounds = [
    problems.some((c) => c.about === "drone") && (drone?.name ?? "the drone"),
    problems.some((c) => c.about === "battery") && (battery?.name ?? "the battery"),
  ].filter(Boolean);

  return (
    <Form
      action={startFlightAction}
      className="grid flex-1 lg:grid-cols-[1fr_minmax(0,42%)] lg:grid-rows-[auto_auto_1fr] 2xl:grid-cols-[minmax(0,27%)_1fr_minmax(0,36%)] 2xl:grid-rows-[auto_1fr]"
    >
      {children}
      <div className="gutter grid content-start gap-8 pb-10 sm:grid-cols-2 2xl:col-start-1 2xl:row-start-2 2xl:grid-cols-1 2xl:pt-4">
        <Pick legend="Which drone?" name="droneId" gear={drones} value={pickedDrone} onPick={setDrone} />
        <Pick legend="Which battery?" name="batteryId" gear={batteries} value={pickedBattery} onPick={setBattery} />
      </div>

      <div className="on-tarmac sticky top-0 z-1 h-48 lg:static lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:h-auto 2xl:col-start-3 2xl:row-start-1 2xl:row-end-3">
        <PreflightPad answers={answers} name={drone?.name} used={next && next.used / next.rule.every} />
      </div>

      <div className="gutter pt-6 pb-10 lg:pt-0 2xl:col-start-2 2xl:row-start-2 2xl:pt-4">
        <h2 className="mb-1 text-2xl">Preflight card</h2>
        <p className="mb-6">Look at each one with your own eyes before you tap.</p>
        <CheckRows answers={answers} onAnswer={(id, answer) => setAnswers((a) => ({ ...a, [id]: answer }))} />
        {problems.length > 0 && <Notes className="mt-8" name="note" label="What is wrong?" required maxLength={200} />}
        {problems.length ? (
          <Submit className="btn-stop mt-6 min-h-16 w-full text-lg">
            <Icon name="stop" className="size-6" />
            {grounds.length ? `Ground ${grounds.join(" and ")}` : "Cancel this flight"}
          </Submit>
        ) : (
          <Submit className="btn mt-6 min-h-16 w-full text-lg">Take off</Submit>
        )}
      </div>
    </Form>
  );
}
