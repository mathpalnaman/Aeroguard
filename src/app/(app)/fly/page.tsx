import type { Metadata } from "next";
import Link from "next/link";
import { PreflightForm } from "@/components/preflight";
import { requireUser } from "@/lib/session";
import { listGear, listOpenFlights } from "@/lib/store";

export const metadata: Metadata = { title: "Start a flight" };

export default async function Fly({ searchParams }: PageProps<"/fly">) {
  const user = await requireUser();
  const { drone } = await searchParams;
  const [gear, open] = await Promise.all([listGear(user.teamId, user.today), listOpenFlights(user.teamId)]);
  const out = new Set(open.flatMap((f) => [f.droneId, f.batteryId]));
  const here = gear
    .filter((g) => !out.has(g.id))
    .toSorted((a, b) => Number(a.status.state === "grounded") - Number(b.status.state === "grounded"));
  const drones = here.filter((g) => g.type === "drone");
  const batteries = here.filter((g) => g.type === "battery");
  const missing = !drones.length ? "drone" : !batteries.length ? "battery" : null;

  return (
    <>
      <div className="gutter pt-7 pb-5 md:pt-10">
        <h1 className="text-3xl">Start a flight</h1>
        {open.length > 0 && (
          <p className="mt-2 text-lg">
            Already in the air:{" "}
            {open.map((f, i) => (
              <span key={f.id}>
                {i > 0 && ", "}
                <Link href={`/fly/${f.id}`} className="link">
                  {f.drone}
                </Link>
              </span>
            ))}
            . Log a flight to use its drone and battery again.
          </p>
        )}
        {missing && (
          <>
            <p className="mt-4 mb-6 text-lg">There is no {missing} here to fly with.</p>
            <Link href={`/gear/new?type=${missing}`} className="btn">
              Add a {missing}
            </Link>
          </>
        )}
      </div>
      {!missing && (
        <PreflightForm
          drones={drones}
          batteries={batteries}
          droneId={drones.find((d) => d.id === drone && d.status.state !== "grounded")?.id}
          today={user.today}
        />
      )}
    </>
  );
}
