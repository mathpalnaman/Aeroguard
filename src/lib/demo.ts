import { randomUUID } from "node:crypto";
import { and, eq, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { flights, gear, gearLog, serviceRules, teams, users } from "@/db/schema";
import { CHECKS } from "./preflight";
import { today } from "./store";
import { addDays, type RuleKind } from "./status";

type SampleRule = { title: string; kind: RuleKind; every: number; used: number };
type Sample = { name: string; model: string; serial: string; base: number; reason?: string; rules: SampleRule[]; batteries: SampleBattery[]; sites: [string, string][] };
type SampleBattery = { name: string; base: number; every: number; used: number };

// `used` is how much of the interval is gone today, so each drone shows a different status.
const SAMPLES: Sample[] = [
  {
    name: "Kestrel",
    model: "Mapping quadcopter, 1.1 kg",
    serial: "SAMPLE-0117",
    base: 2500,
    rules: [
      { title: "Change propellers", kind: "hours", every: 1500, used: 610 },
      { title: "Check compass and GPS", kind: "date", every: 90, used: 38 },
    ],
    batteries: [
      { name: "Kestrel A", base: 101, every: 200, used: 74 },
      { name: "Kestrel B", base: 88, every: 100, used: 93 },
    ],
    sites: [
      ["Mill Lane quarry", "Stockpile survey, 80 m grid"],
      ["North canal, east bank", ""],
      ["Plot 14, ring road", "Wind picked up near the end"],
    ],
  },
  {
    name: "Heron",
    model: "Crop sprayer, 14 kg",
    serial: "SAMPLE-0204",
    base: 5400,
    rules: [
      { title: "Service motors", kind: "hours", every: 3000, used: 2885 },
      { title: "Flush spray lines", kind: "date", every: 30, used: 11 },
    ],
    batteries: [
      { name: "Heron A", base: 70, every: 150, used: 52 },
      { name: "Heron B", base: 193, every: 150, used: 150 },
    ],
    sites: [
      ["Rao farm, lower field", "Wheat, second pass"],
      ["Rao farm, orchard side", "Kept 5 m off the trees"],
    ],
  },
  {
    name: "Magpie",
    model: "Film drone, 3.9 kg",
    serial: "SAMPLE-0090",
    base: 1310,
    rules: [{ title: "Yearly check", kind: "date", every: 365, used: 369 }],
    batteries: [{ name: "Magpie A", base: 52, every: 200, used: 31 }],
    sites: [["Old harbour", "Sunrise shot, two takes"]],
  },
  {
    name: "Wren",
    model: "Roof and solar inspection, 0.9 kg",
    serial: "SAMPLE-0322",
    base: 1900,
    reason: "Camera shakes. New damper is ordered",
    rules: [{ title: "Change propellers", kind: "hours", every: 1500, used: 905 }],
    batteries: [{ name: "Wren A", base: 65, every: 200, used: 49 }],
    sites: [
      ["School roof, block C", "Two cracked tiles by the gutter"],
      ["Solar yard, rows 1 to 12", ""],
    ],
  },
];
const MINUTES = [18, 22, 14, 25, 19, 11, 23, 16];
const FLIGHTS = 48;

/** Each visitor gets their own sample team, so people trying the demo never see each other. */
export async function createDemo(timeZone: string) {
  const db = await getDb();
  const day = today(timeZone);
  return db.transaction(async (tx) => {
    // Sample teams last a day. Clearing them here saves running a scheduled job.
    await tx.delete(teams).where(and(eq(teams.isDemo, true), lt(teams.createdAt, new Date(Date.now() - 86_400_000))));

    const teamId = randomUUID();
    await tx.insert(teams).values({ id: teamId, name: "Sample team", timeZone, inviteCode: randomUUID(), isDemo: true });
    const pilots = ["Sam Reed", "Asha Nair", "Tomas Lind"].map((name, i) => ({
      id: randomUUID(),
      teamId,
      name,
      role: i ? ("pilot" as const) : ("owner" as const),
    }));
    await tx.insert(users).values(pilots);

    const drones = SAMPLES.map((s) => ({ ...s, id: randomUUID(), batteries: s.batteries.map((b) => ({ ...b, id: randomUUID() })) }));
    const flown = Array.from({ length: FLIGHTS }, (_, i) => {
      const drone = drones[[0, 1, 0, 3, 1, 0, 2, 1][i % 8]];
      const [site, notes] = drone.sites[i % drone.sites.length];
      return {
        teamId,
        pilotId: pilots[[0, 1, 0, 2, 1, 0, 0][i % 7]].id,
        droneId: drone.id,
        batteryId: drone.batteries[(i >> 1) % drone.batteries.length].id,
        checks: CHECKS.map((c) => c.label),
        flownOn: addDays(day, -Math.floor(((FLIGHTS - i) * 70) / FLIGHTS)),
        site,
        notes,
        minutes: MINUTES[(i * 5) % 8],
        createdAt: new Date(Date.now() - (FLIGHTS - i) * 60_000),
      };
    });

    const items = drones.flatMap((d) => [
      {
        row: { id: d.id, teamId, type: "drone" as const, name: d.name, model: d.model, serial: d.serial, baseUsage: d.base, groundedReason: d.reason },
        usage: d.base + flown.filter((f) => f.droneId === d.id).reduce((n, f) => n + f.minutes, 0),
        rules: d.rules,
      },
      ...d.batteries.map((b) => ({
        row: { id: b.id, teamId, type: "battery" as const, name: b.name, model: "", serial: "", baseUsage: b.base },
        usage: b.base + flown.filter((f) => f.batteryId === b.id).length,
        rules: [{ title: "Capacity test", kind: "cycles" as const, every: b.every, used: b.used }],
      })),
    ]);
    await tx.insert(gear).values(items.map((i) => i.row));
    await tx.insert(serviceRules).values(
      items.flatMap(({ row, usage, rules }) =>
        rules.map(({ title, kind, every, used }) => ({
          teamId,
          gearId: row.id,
          title,
          kind,
          every,
          lastUsage: kind === "date" ? usage : usage - used,
          lastOn: kind === "date" ? addDays(day, -used) : day,
        })),
      ),
    );
    await tx.insert(gearLog).values(
      items.flatMap(({ row, usage, rules }) => [
        ...rules
          .filter((r) => r.kind === "date")
          .map((r) => ({ teamId, gearId: row.id, byId: pilots[1].id, event: "service" as const, note: r.title, onDate: addDays(day, -r.used), atUsage: row.baseUsage, createdAt: new Date(Date.now() - 60_000) })),
        ...("groundedReason" in row && row.groundedReason
          ? [{ teamId, gearId: row.id, byId: pilots[2].id, event: "grounded" as const, note: row.groundedReason, onDate: addDays(day, -1), atUsage: usage }]
          : []),
      ]),
    );
    await tx.insert(flights).values(flown);
    return pilots[0].id;
  });
}
