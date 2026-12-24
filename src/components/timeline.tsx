import { addDays, formatMinutes } from "@/lib/status";

const DAYS = 30;
export const timelineStart = (today: string) => addDays(today, 1 - DAYS);

/** One row per drone, one bar per day flown. The logbook table holds the same facts as text. */
export function Timeline({
  drones,
  days,
  today,
}: {
  drones: { id: string; name: string }[];
  days: { droneId: string; flownOn: string; minutes: number; flights: number }[];
  today: string;
}) {
  const start = timelineStart(today);
  const dates = Array.from({ length: DAYS }, (_, i) => addDays(start, i));
  const max = Math.max(1, ...days.map((d) => d.minutes));
  const grid = { gridTemplateColumns: `repeat(${DAYS}, minmax(0, 1fr))` };

  return (
    <div className="grid gap-y-5">
      {drones.map((drone) => {
        const own = new Map(days.filter((d) => d.droneId === drone.id).map((d) => [d.flownOn, d]));
        const total = [...own.values()].reduce((n, d) => n + d.minutes, 0);
        return (
          <div key={drone.id} className="grid gap-x-6 gap-y-1 lg:grid-cols-[13rem_1fr] lg:items-end">
            <p className="flex items-baseline justify-between gap-3 lg:block">
              <span className="font-head text-xl font-bold wrap-anywhere">{drone.name}</span>
              <span className="lg:block">{total ? formatMinutes(total) : "Not flown"}</span>
            </p>
            <div className="grid h-20 items-end gap-0.5 border-b-3 border-ink sm:gap-1" style={grid} aria-hidden>
              {dates.map((date) => {
                const day = own.get(date);
                return (
                  <div key={date} className="flex h-full flex-col justify-end" title={day && `${date}: ${day.minutes} min`}>
                    {day && (
                      <>
                        <span className="hidden text-center text-sm leading-tight font-bold xl:block">{day.minutes}</span>
                        <div className="bg-ink" style={{ height: `${Math.max(8, (day.minutes / max) * 72)}%` }} />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <div className="grid gap-x-6 lg:grid-cols-[13rem_1fr]" aria-hidden>
        <span className="hidden lg:block">Minutes per day</span>
        <div className="grid gap-0.5 text-center text-sm sm:gap-1" style={grid}>
          {dates.map((date, i) => (
            <span key={date} className={`whitespace-nowrap ${i === DAYS - 1 ? "font-bold" : i % 7 === 1 ? "" : "invisible xl:visible"}`}>
              <span className="inline-flex justify-center w-0">{Number(date.slice(8))}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
