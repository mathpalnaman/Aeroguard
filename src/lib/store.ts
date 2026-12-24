import { and, asc, count, desc, eq, gte, isNotNull, isNull, or, sql, sum } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, type Db } from "@/db";
import { flights, gear, gearLog, serviceRules, users } from "@/db/schema";
import { isDuplicate, UserError } from "./errors";
import { CHECKS } from "./preflight";
import { addDays, checkGear, formatUsage, type GearType, type RuleKind } from "./status";

/** Who is asking. Every function below only sees rows of this team. */
export type Actor = { id: string; teamId: string };
type Tx = Pick<Db, "select" | "insert" | "update" | "delete">;

export const today = (timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());

const missing = () => new UserError("This is not in your team's logbook. It may have been removed.");

// ---- Drones and batteries

/** Usage is always added up from the flights, so fixing a flight fixes the hours too. */
async function loadGear(tx: Tx, teamId: string, day: string, id?: string) {
  const rows = await tx
    .select()
    .from(gear)
    .where(and(eq(gear.teamId, teamId), id ? eq(gear.id, id) : isNull(gear.retiredAt)))
    .orderBy(asc(gear.name));
  const rules = await tx
    .select()
    .from(serviceRules)
    .where(and(eq(serviceRules.teamId, teamId), id ? eq(serviceRules.gearId, id) : undefined))
    .orderBy(asc(serviceRules.createdAt));
  const droneMinutes = await tx
    .select({ id: flights.droneId, total: sum(flights.minutes).mapWith(Number) })
    .from(flights)
    .where(and(eq(flights.teamId, teamId), isNotNull(flights.minutes), id ? eq(flights.droneId, id) : undefined))
    .groupBy(flights.droneId);
  const batteryCycles = await tx
    .select({ id: flights.batteryId, total: count() })
    .from(flights)
    .where(and(eq(flights.teamId, teamId), isNotNull(flights.minutes), id ? eq(flights.batteryId, id) : undefined))
    .groupBy(flights.batteryId);
  const flown = new Map([...droneMinutes, ...batteryCycles].map((r) => [r.id, r.total]));

  return rows.map((row) => {
    const usage = row.baseUsage + (flown.get(row.id) ?? 0);
    const own = rules.filter((r) => r.gearId === row.id);
    return { ...row, usage, rules: own, status: checkGear({ ...row, usage, rules: own }, day) };
  });
}

export type Gear = Awaited<ReturnType<typeof loadGear>>[number];

export const listGear = async (teamId: string, day: string) => loadGear(await getDb(), teamId, day);

export const listRetired = async (teamId: string) =>
  (await getDb())
    .select({ id: gear.id, name: gear.name })
    .from(gear)
    .where(and(eq(gear.teamId, teamId), isNotNull(gear.retiredAt)))
    .orderBy(asc(gear.name));

export async function getGear(teamId: string, id: string, day: string) {
  const db = await getDb();
  const [item] = await loadGear(db, teamId, day, id);
  if (!item) return null;
  const log = await db
    .select({ id: gearLog.id, event: gearLog.event, note: gearLog.note, onDate: gearLog.onDate, atUsage: gearLog.atUsage, by: users.name })
    .from(gearLog)
    .innerJoin(users, eq(users.id, gearLog.byId))
    .where(and(eq(gearLog.teamId, teamId), eq(gearLog.gearId, id)))
    .orderBy(desc(gearLog.createdAt))
    .limit(50);
  return { ...item, log };
}

async function needGear(tx: Tx, teamId: string, id: string, day: string, type?: GearType) {
  const [item] = await loadGear(tx, teamId, day, id);
  if (!item || (type && item.type !== type)) throw missing();
  if (item.retiredAt) throw new UserError(`${item.name} is retired. Bring it back first.`);
  return item;
}

export async function addGear(
  actor: Actor,
  input: { type: GearType; name: string; model: string; serial: string; baseUsage: number },
) {
  const db = await getDb();
  const [row] = await db
    .insert(gear)
    .values({ ...input, teamId: actor.teamId })
    .returning({ id: gear.id });
  return row.id;
}

export async function editGear(actor: Actor, id: string, input: { name: string; model: string; serial: string }) {
  const db = await getDb();
  const rows = await db
    .update(gear)
    .set({ name: input.name, model: input.model, serial: input.serial })
    .where(and(eq(gear.id, id), eq(gear.teamId, actor.teamId)))
    .returning({ id: gear.id });
  if (!rows.length) throw missing();
}

export async function setRetired(actor: Actor, id: string, retired: boolean) {
  const db = await getDb();
  if (retired) {
    const open = await db
      .select({ id: flights.id })
      .from(flights)
      .where(and(eq(flights.teamId, actor.teamId), isNull(flights.minutes), sql`${id} in (${flights.droneId}, ${flights.batteryId})`));
    if (open.length) throw new UserError("This is on a flight that is not logged yet. Finish that flight first.");
  }
  const rows = await db
    .update(gear)
    .set({ retiredAt: retired ? new Date() : null })
    .where(and(eq(gear.id, id), eq(gear.teamId, actor.teamId)))
    .returning({ id: gear.id });
  if (!rows.length) throw missing();
}

async function ground(tx: Tx, actor: Actor, item: Gear, reason: string, day: string) {
  await tx
    .update(gear)
    .set({ groundedReason: reason })
    .where(and(eq(gear.id, item.id), eq(gear.teamId, actor.teamId)));
  await tx.insert(gearLog).values({
    teamId: actor.teamId,
    gearId: item.id,
    byId: actor.id,
    event: "grounded",
    note: reason,
    onDate: day,
    atUsage: item.usage,
  });
}

export async function groundGear(actor: Actor, id: string, reason: string, day: string) {
  const db = await getDb();
  await db.transaction(async (tx) => ground(tx, actor, await needGear(tx, actor.teamId, id, day), reason, day));
}

export async function returnGear(actor: Actor, id: string, note: string, day: string) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const item = await needGear(tx, actor.teamId, id, day);
    if (!item.groundedReason) throw new UserError(`Nobody has grounded ${item.name}.`);
    await tx.update(gear).set({ groundedReason: null }).where(eq(gear.id, item.id));
    await tx.insert(gearLog).values({
      teamId: actor.teamId,
      gearId: id,
      byId: actor.id,
      event: "returned",
      note,
      onDate: day,
      atUsage: item.usage,
    });
  });
}

// ---- Service rules

export async function addRule(
  actor: Actor,
  gearId: string,
  input: { title: string; kind: RuleKind; every: number; used: number },
  day: string,
) {
  const db = await getDb();
  const item = await needGear(db, actor.teamId, gearId, day);
  if (input.kind === (item.type === "drone" ? "cycles" : "hours")) {
    throw new UserError(item.type === "drone" ? "Drones are counted in hours, not cycles." : "Batteries are counted in cycles, not hours.");
  }
  const byDate = input.kind === "date";
  if (!byDate && input.used > item.usage) {
    throw new UserError(`${item.name} has only done ${formatUsage(item.type, item.usage)} in total. Use a smaller number.`);
  }
  await db.insert(serviceRules).values({
    teamId: actor.teamId,
    gearId,
    title: input.title,
    kind: input.kind,
    every: input.every,
    lastUsage: item.usage - (byDate ? 0 : input.used),
    lastOn: addDays(day, byDate ? -input.used : 0),
  });
}

export async function deleteRule(actor: Actor, id: string) {
  const db = await getDb();
  const rows = await db
    .delete(serviceRules)
    .where(and(eq(serviceRules.id, id), eq(serviceRules.teamId, actor.teamId)))
    .returning({ gearId: serviceRules.gearId });
  if (!rows.length) throw missing();
}

export async function markServiced(actor: Actor, ruleId: string, day: string) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [rule] = await tx
      .select()
      .from(serviceRules)
      .where(and(eq(serviceRules.id, ruleId), eq(serviceRules.teamId, actor.teamId)));
    if (!rule) throw missing();
    const item = await needGear(tx, actor.teamId, rule.gearId, day);
    await tx.update(serviceRules).set({ lastUsage: item.usage, lastOn: day }).where(eq(serviceRules.id, rule.id));
    await tx.insert(gearLog).values({
      teamId: actor.teamId,
      gearId: item.id,
      byId: actor.id,
      event: "service",
      note: rule.title,
      onDate: day,
      atUsage: item.usage,
    });
  });
}

// ---- Flights

/** Passing checks open a flight. A failed check grounds the drone or battery it is about. */
export async function startFlight(
  actor: Actor,
  input: { droneId: string; batteryId: string; problems: string[]; note: string },
  day: string,
): Promise<{ flightId: string } | { groundedIds: string[] }> {
  const db = await getDb();
  try {
    return await db.transaction(async (tx) => {
      const drone = await needGear(tx, actor.teamId, input.droneId, day, "drone");
      const battery = await needGear(tx, actor.teamId, input.batteryId, day, "battery");
      for (const item of [drone, battery]) {
        if (item.status.state === "grounded") {
          throw new UserError(`${item.name} is grounded. ${item.status.reasons.join(". ")}.`);
        }
      }

      if (input.problems.length) {
        const failed = CHECKS.filter((c) => input.problems.includes(c.id));
        const bad = [drone, battery].filter((item) => failed.some((c) => c.about === item.type));
        for (const item of bad) await ground(tx, actor, item, input.note, day);
        return { groundedIds: bad.map((item) => item.id) };
      }

      const [flight] = await tx
        .insert(flights)
        .values({
          teamId: actor.teamId,
          pilotId: actor.id,
          droneId: drone.id,
          batteryId: battery.id,
          checks: CHECKS.map((c) => c.label),
          flownOn: day,
        })
        .returning({ id: flights.id });
      return { flightId: flight.id };
    });
  } catch (error) {
    if (isDuplicate(error)) {
      throw new UserError("This drone or battery is already on a flight. Log that flight first.");
    }
    throw error;
  }
}

export type FlightInput = { pilotId: string; site: string; flownOn: string; minutes: number; notes: string };

async function saveFlight(actor: Actor, id: string, input: FlightInput, day: string, logged: boolean) {
  if (input.flownOn > day) throw new UserError("The flight date is in the future.");
  const db = await getDb();
  const [pilot] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, input.pilotId), eq(users.teamId, actor.teamId)));
  if (!pilot) throw new UserError("Pick a pilot from your team.");
  const { pilotId, site, flownOn, minutes, notes } = input;
  const rows = await db
    .update(flights)
    .set({ pilotId, site, flownOn, minutes, notes })
    .where(
      and(
        eq(flights.id, id),
        eq(flights.teamId, actor.teamId),
        logged ? isNotNull(flights.minutes) : isNull(flights.minutes),
      ),
    )
    .returning({ droneId: flights.droneId });
  if (!rows.length) {
    throw new UserError(logged ? "This flight is not in your logbook." : "This flight is already logged. Look in the logbook.");
  }
  return rows[0].droneId;
}

export const logFlight = (actor: Actor, id: string, input: FlightInput, day: string) =>
  saveFlight(actor, id, input, day, false);
export const editFlight = (actor: Actor, id: string, input: FlightInput, day: string) =>
  saveFlight(actor, id, input, day, true);

export async function deleteFlight(actor: Actor, id: string) {
  const db = await getDb();
  const rows = await db
    .delete(flights)
    .where(and(eq(flights.id, id), eq(flights.teamId, actor.teamId)))
    .returning({ id: flights.id });
  if (!rows.length) throw missing();
}

const drone = alias(gear, "drone");
const battery = alias(gear, "battery");

function flightRows(db: Db) {
  return db
    .select({
      id: flights.id,
      flownOn: flights.flownOn,
      site: flights.site,
      minutes: flights.minutes,
      notes: flights.notes,
      checks: flights.checks,
      createdAt: flights.createdAt,
      pilotId: flights.pilotId,
      pilot: users.name,
      droneId: flights.droneId,
      drone: drone.name,
      batteryId: flights.batteryId,
      battery: battery.name,
    })
    .from(flights)
    .innerJoin(users, eq(users.id, flights.pilotId))
    .innerJoin(drone, eq(drone.id, flights.droneId))
    .innerJoin(battery, eq(battery.id, flights.batteryId))
    .$dynamic();
}

export type Flight = Awaited<ReturnType<typeof flightRows>>[number];

export async function getFlight(teamId: string, id: string) {
  const [flight] = await flightRows(await getDb()).where(and(eq(flights.id, id), eq(flights.teamId, teamId)));
  return flight ?? null;
}

export const listOpenFlights = async (teamId: string) =>
  flightRows(await getDb())
    .where(and(eq(flights.teamId, teamId), isNull(flights.minutes)))
    .orderBy(asc(flights.createdAt));

/** Minutes flown per drone and day, for the timeline. */
export const minutesByDay = async (teamId: string, from: string) =>
  (await getDb())
    .select({ droneId: flights.droneId, flownOn: flights.flownOn, minutes: sum(flights.minutes).mapWith(Number), flights: count() })
    .from(flights)
    .where(and(eq(flights.teamId, teamId), isNotNull(flights.minutes), gte(flights.flownOn, from)))
    .groupBy(flights.droneId, flights.flownOn);

export const totalsByPilot = async (teamId: string) =>
  (await getDb())
    .select({ pilotId: flights.pilotId, name: users.name, minutes: sum(flights.minutes).mapWith(Number), flights: count() })
    .from(flights)
    .innerJoin(users, eq(users.id, flights.pilotId))
    .where(and(eq(flights.teamId, teamId), isNotNull(flights.minutes)))
    .groupBy(flights.pilotId, users.name)
    .orderBy(desc(sum(flights.minutes)));

export const listGearFlights = async (teamId: string, gearId: string) =>
  flightRows(await getDb())
    .where(and(loggedBy(teamId), or(eq(flights.droneId, gearId), eq(flights.batteryId, gearId))))
    .orderBy(...newestFirst)
    .limit(8);

const newestFirst = [desc(flights.flownOn), desc(flights.createdAt), desc(flights.id)];
const loggedBy = (teamId: string) => and(eq(flights.teamId, teamId), isNotNull(flights.minutes));

/** One page of the logbook, with the total of all older pages like the foot of a paper logbook. */
export async function listFlights(teamId: string, page: number, size: number) {
  const db = await getDb();
  const [all] = await db
    .select({ flights: count(), minutes: sum(flights.minutes).mapWith(Number) })
    .from(flights)
    .where(loggedBy(teamId));
  const older = db
    .select({ minutes: flights.minutes })
    .from(flights)
    .where(loggedBy(teamId))
    .orderBy(...newestFirst)
    .offset(page * size)
    .as("older");
  const [before] = await db.select({ minutes: sum(older.minutes).mapWith(Number) }).from(older);
  const rows = await flightRows(db)
    .where(loggedBy(teamId))
    .orderBy(...newestFirst)
    .limit(size)
    .offset((page - 1) * size);
  return {
    rows,
    pages: Math.max(1, Math.ceil(all.flights / size)),
    totalMinutes: all.minutes ?? 0,
    broughtForward: before.minutes ?? 0,
  };
}

export const allFlights = async (teamId: string) =>
  flightRows(await getDb())
    .where(loggedBy(teamId))
    .orderBy(...newestFirst);
