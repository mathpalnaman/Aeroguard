import Link from "next/link";
import { formatMinutes } from "@/lib/status";

export type Row = {
  id: string;
  flownOn: string;
  site: string | null;
  drone: string;
  battery: string;
  pilot: string;
  minutes: number | null;
  notes: string;
};

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const showDate = (date: string) => `${dayMonth.format(new Date(date))} ${date.slice(0, 4)}`;

const wide = "hidden md:table-cell";
const cell = "py-3.5 pr-4 align-top last:pr-0 lg:pr-8";

export function LogbookTable({ rows, linked, hideDrone, totals }: { rows: Row[]; linked?: boolean; hideDrone?: boolean; totals?: [string, number][] }) {
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="border-b-3 border-ink">
          <th scope="col" className={cell}>Date</th>
          <th scope="col" className={`${cell} w-full md:w-auto`}>Place</th>
          <th scope="col" className={`${cell} hidden 2xl:table-cell`}>Notes</th>
          {!hideDrone && <th scope="col" className={`${cell} ${wide}`}>Drone</th>}
          <th scope="col" className={`${cell} ${wide}`}>Battery</th>
          <th scope="col" className={`${cell} ${wide}`}>Pilot</th>
          <th scope="col" className={`${cell} text-right`}>Minutes</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="border-b border-line hover:bg-concrete">
            <td className={`${cell} whitespace-nowrap`}>
              {dayMonth.format(new Date(row.flownOn))} <span className="block text-sm text-soft md:inline md:text-base">{row.flownOn.slice(0, 4)}</span>
            </td>
            <td className={`${cell} wrap-anywhere`}>
              {linked ? (
                <Link href={`/logbook/${row.id}`} className="-my-3.5 block py-3.5 font-bold underline decoration-line decoration-2 underline-offset-4 hover:decoration-sock">
                  {row.site}
                </Link>
              ) : (
                <strong>{row.site}</strong>
              )}
              <span className="mt-0.5 block text-sm md:hidden">
                {row.drone} on {row.battery}, {row.pilot}
              </span>
              {row.notes && <span className="mt-0.5 block text-sm text-soft 2xl:hidden">{row.notes}</span>}
            </td>
            <td className={`${cell} hidden wrap-anywhere text-soft 2xl:table-cell`}>{row.notes}</td>
            {!hideDrone && <td className={`${cell} ${wide} wrap-anywhere`}>{row.drone}</td>}
            <td className={`${cell} ${wide} wrap-anywhere`}>{row.battery}</td>
            <td className={`${cell} ${wide} wrap-anywhere`}>{row.pilot}</td>
            <td className={`${cell} text-right font-head text-xl leading-6 font-bold`}>{row.minutes}</td>
          </tr>
        ))}
      </tbody>
      {totals && (
        <tfoot className="border-t-3 border-ink">
          {totals.map(([label, minutes], i) => (
            <tr key={label} className={i === totals.length - 1 ? "border-t-3 border-ink" : ""}>
              <td colSpan={hideDrone ? 6 : 7} className={i === totals.length - 1 ? "py-3" : "py-2"}>
                <span className="flex items-baseline justify-between gap-4 font-bold">
                  {label}
                  <span className={`font-head ${i === totals.length - 1 ? "text-2xl" : "text-xl"}`}>{formatMinutes(minutes)}</span>
                </span>
              </td>
            </tr>
          ))}
        </tfoot>
      )}
    </table>
  );
}
