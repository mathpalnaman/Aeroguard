import type { State } from "@/lib/status";
import { Pad } from "./drone";

/** A whole page with nothing on it yet: an empty stand, one sentence and one way on. */
export function Blank({ title, text, state = "ready", children }: { title: string; text: string; state?: State; children: React.ReactNode }) {
  return (
    <div className="on-tarmac grid flex-1 content-center items-center gap-8 py-10 lg:grid-cols-2">
      <Pad state={state} spin={state === "ready" ? "once" : "off"} className="mx-auto w-3/5 max-w-[66dvh] lg:w-4/5" />
      <div className="gutter">
        <h1 className="text-4xl">{title}</h1>
        <p className="mt-4 mb-7 max-w-[45ch] text-lg">{text}</p>
        {children}
      </div>
    </div>
  );
}
