import type { State } from "@/lib/status";
import { Icon, type IconName } from "./icons";

export const STATES: Record<State, { word: string; icon: IconName; sign: string; bar: string }> = {
  ready: { word: "Ready", icon: "tick", sign: "bg-ready text-white", bar: "bg-ready" },
  soon: { word: "Due soon", icon: "clock", sign: "bg-soon text-ink", bar: "bg-soon" },
  grounded: { word: "Grounded", icon: "stop", sign: "bg-grounded text-white", bar: "bg-grounded" },
};

/** An airfield sign: a solid board with a thin line inside the edge. */
export function Sign({ state, label, big }: { state: State; label?: string; big?: boolean }) {
  const { word, icon, sign } = STATES[state];
  return (
    <span key={state} className={`sign-in inline-flex shrink-0 rounded-xs whitespace-nowrap ${big ? "p-1.5" : "p-0.5"} ${sign}`}>
      <span
        className={`inline-flex items-center border-current font-head font-bold ${
          big ? "gap-3 border-3 px-5 py-1.5 text-2xl" : "gap-1.5 border px-2.5 text-lg leading-snug"
        }`}
      >
        <Icon name={icon} className={big ? "size-8" : "size-4.5"} />
        {label ?? word}
      </span>
    </span>
  );
}

/** How much of a service interval is used. The notch marks where "due soon" starts. */
export function UsageBar({ used, every, state }: { used: number; every: number; state: State }) {
  return (
    <div className="relative h-5 overflow-hidden border-2 border-ink bg-white" aria-hidden>
      <div
        className={`h-full origin-left transition-transform duration-500 ease-out ${STATES[state].bar}`}
        style={{ transform: `scaleX(${Math.min(1, Math.max(0, used / every))})` }}
      />
      <div className="absolute inset-y-0 left-[90%] w-0.5 bg-ink" />
    </div>
  );
}
