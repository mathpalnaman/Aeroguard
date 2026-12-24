"use client";

import { useState } from "react";
import { checkGear, checkRule, formatMinutes, type Rule } from "@/lib/status";
import { Pad } from "./drone";
import { Sign } from "./status-tag";

const EVERY = 25 * 60;
const START = 21 * 60 + 25;
const FLIGHT = 20;
const DAY = "2026-01-01";

/** One sample drone on its stand. Runs the same status check as the real app, in the browser. */
export function TryIt() {
  const [usage, setUsage] = useState(START);
  const [lastUsage, setLastUsage] = useState(0);
  const rule: Rule = { title: "Change propellers", kind: "hours", every: EVERY, lastUsage, lastOn: DAY };
  const { state } = checkGear({ groundedReason: null, usage, rules: [rule] }, DAY);
  const { used, text } = checkRule(rule, usage, DAY);

  return (
    <div className="stand flex w-full flex-col items-center gap-6 lg:gap-8">
      <Pad
        key={`${usage}-${lastUsage}`}
        state={state}
        used={used / EVERY}
        spin={state === "grounded" ? "off" : "once"}
        move={usage > START && usage !== lastUsage ? "hop" : undefined}
        className="w-full max-w-[min(100%,40rem,52dvh)]"
      />
      <div className="grid w-full max-w-2xl gap-x-8 gap-y-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <p className="font-head text-2xl font-bold">Kestrel</p>
          <p className="mt-1 text-lg">
            A sample drone. Flown {formatMinutes(usage)}. New propellers: <strong>{text}</strong>.
          </p>
        </div>
        <div aria-live="polite">
          <Sign big state={state} label={state === "ready" ? "Ready to fly" : undefined} />
        </div>
        <button
          type="button"
          className="btn-plain min-h-16 text-lg sm:col-span-2"
          onClick={() => (state === "grounded" ? setLastUsage(usage) : setUsage(usage + FLIGHT))}
        >
          {state === "grounded" ? "Change the propellers" : `Log a ${FLIGHT} minute flight`}
        </button>
      </div>
    </div>
  );
}
