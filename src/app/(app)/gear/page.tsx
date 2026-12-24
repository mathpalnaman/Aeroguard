import type { Metadata } from "next";
import Link from "next/link";
import { Sign, UsageBar } from "@/components/status-tag";
import { requireUser } from "@/lib/session";
import { formatUsage, mostUrgent } from "@/lib/status";
import { listGear, listRetired, type Gear } from "@/lib/store";

export const metadata: Metadata = { title: "Drones and batteries" };

const cell = "py-4 pr-4 align-top last:pr-0 lg:pr-8";

function GearTable({ gear, today }: { gear: Gear[]; today: string }) {
  const show = { model: gear.some((g) => g.model), serial: gear.some((g) => g.serial) };
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="border-b-3 border-ink">
          <th scope="col" className={cell}>Name</th>
          {show.model && <th scope="col" className={`${cell} hidden xl:table-cell`}>Model</th>}
          {show.serial && <th scope="col" className={`${cell} hidden 2xl:table-cell`}>Serial number</th>}
          <th scope="col" className={`${cell} hidden sm:table-cell`}>In total</th>
          <th scope="col" className={`${cell} hidden w-[34%] md:table-cell`}>Next service</th>
          <th scope="col" className={cell}>Status</th>
        </tr>
      </thead>
      <tbody>
        {gear.map((item) => {
          const next = mostUrgent(item.rules, item.usage, today);
          const line = next && `${next.rule.title}: ${next.text}`;
          return (
            <tr key={item.id} className="border-b border-line hover:bg-concrete">
              <td className={cell}>
                <Link href={`/gear/${item.id}`} className="font-head text-xl font-bold underline decoration-line decoration-3 underline-offset-4 wrap-anywhere hover:decoration-sock">
                  {item.name}
                </Link>
                <span className="mt-1.5 block sm:hidden">{formatUsage(item.type, item.usage)}</span>
                {line && <span className="block text-sm wrap-anywhere text-soft md:hidden">{line}</span>}
              </td>
              {show.model && <td className={`${cell} hidden wrap-anywhere xl:table-cell`}>{item.model}</td>}
              {show.serial && <td className={`${cell} hidden wrap-anywhere 2xl:table-cell`}>{item.serial}</td>}
              <td className={`${cell} hidden whitespace-nowrap sm:table-cell`}>{formatUsage(item.type, item.usage)}</td>
              <td className={`${cell} hidden md:table-cell`}>
                {next ? (
                  <>
                    <p className="mb-1.5 wrap-anywhere">{line}</p>
                    <UsageBar used={next.used} every={next.rule.every} state={next.state} />
                  </>
                ) : (
                  <span className="text-soft">Nothing to watch yet</span>
                )}
              </td>
              <td className={cell}>
                <Sign state={item.status.state} />
                {item.groundedReason && <p className="mt-1.5 max-w-60 text-sm wrap-anywhere">{item.groundedReason}</p>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default async function GearPage() {
  const user = await requireUser();
  const [gear, retired] = await Promise.all([listGear(user.teamId, user.today), listRetired(user.teamId)]);
  const groups = [
    ["drone", "Drones"],
    ["battery", "Batteries"],
  ] as const;

  return (
    <div className="gutter py-7 md:py-10">
      <h1 className="text-3xl">Drones and batteries</h1>
      {groups.map(([type, title]) => {
        const own = gear.filter((g) => g.type === type);
        return (
          <section key={type} className="mt-8 md:mt-10">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-2xl">{title}</h2>
              <Link href={`/gear/new?type=${type}`} className="btn">
                Add a {type}
              </Link>
            </div>
            {own.length ? <GearTable gear={own} today={user.today} /> : <p className="border-t-3 border-ink py-5 text-lg">None yet.</p>}
          </section>
        );
      })}
      {retired.length > 0 && (
        <p className="mt-8 text-lg">
          Retired:{" "}
          {retired.map((item, i) => (
            <span key={item.id}>
              {i > 0 && ", "}
              <Link href={`/gear/${item.id}`} className="link">
                {item.name}
              </Link>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
