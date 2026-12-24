import { eq } from "drizzle-orm";
import { beforeAll, expect, test } from "vitest";
import { getDb } from "@/db";
import { flights, serviceRules, users } from "@/db/schema";
import * as accounts from "./accounts";
import { toCsv } from "./csv";
import { createDemo } from "./demo";
import * as store from "./store";
import type { Actor } from "./store";
import { checkPassword, hashPassword } from "./password";
import { addGearSchema, flightSchema, preflightSchema, signUpSchema, timeZone } from "./validate";

const day = store.today("UTC");
let count = 0;

async function newTeam(invite = "") {
  const email = `pilot${++count}@example.com`;
  const id = await accounts.signUp({ name: "Pilot", email, password: "correct horse", teamName: "Team", timeZone: "UTC", invite });
  const token = await accounts.createSession(id);
  const user = (await accounts.userForToken(token))!;
  return { user, token, email };
}

async function kit(actor: Actor) {
  const base = { model: "", serial: "", baseUsage: 0 };
  const droneId = await store.addGear(actor, { ...base, type: "drone", name: "Kite" });
  const batteryId = await store.addGear(actor, { ...base, type: "battery", name: "A" });
  return { droneId, batteryId };
}

async function fly(actor: Actor, gear: { droneId: string; batteryId: string }, minutes: number) {
  const started = await store.startFlight(actor, { ...gear, problems: [], note: "" }, day);
  if (!("flightId" in started)) throw new Error("not started");
  await store.logFlight(actor, started.flightId, { pilotId: actor.id, site: "Field", flownOn: day, minutes, notes: "" }, day);
  return started.flightId;
}

const state = async (actor: Actor, id: string) => (await store.getGear(actor.teamId, id, day))!.status.state;

let a: Actor;
let b: Actor;
beforeAll(async () => {
  a = (await newTeam()).user;
  b = (await newTeam()).user;
});

test("flights add up to hours and cycles, move the status, and block at the limit", async () => {
  const gear = await kit(a);
  const rule0 = { title: "Propellers", kind: "hours" as const, every: 60, used: 0 };
  await expect(store.addRule(a, gear.droneId, { ...rule0, used: 5 }, day)).rejects.toThrow("only done 0 min");
  await expect(store.addRule(a, gear.droneId, { ...rule0, kind: "cycles" }, day)).rejects.toThrow("counted in hours");
  await store.addRule(a, gear.droneId, rule0, day);
  expect(await state(a, gear.droneId)).toBe("ready");
  await fly(a, gear, 55);
  expect(await state(a, gear.droneId)).toBe("soon");
  const last = await fly(a, gear, 10);
  expect(await store.getGear(a.teamId, gear.droneId, day)).toMatchObject({ usage: 65, status: { state: "grounded" } });
  expect(await store.getGear(a.teamId, gear.batteryId, day)).toMatchObject({ usage: 2 });
  await expect(fly(a, gear, 5)).rejects.toThrow("Kite is grounded. Propellers: 5 min overdue.");

  await store.editFlight(a, last, { pilotId: a.id, site: "Field", flownOn: day, minutes: 1, notes: "" }, day);
  expect(await state(a, gear.droneId)).toBe("soon");

  const [rule] = (await store.getGear(a.teamId, gear.droneId, day))!.rules;
  await store.markServiced(a, rule.id, day);
  const after = (await store.getGear(a.teamId, gear.droneId, day))!;
  expect(after.status.state).toBe("ready");
  expect(after.log[0]).toMatchObject({ event: "service", atUsage: 56 });
});

test("a failed check grounds only what it is about", async () => {
  const gear = await kit(a);
  expect(await store.startFlight(a, { ...gear, problems: ["weather"], note: "Too windy" }, day)).toEqual({ groundedIds: [] });
  expect(await store.startFlight(a, { ...gear, problems: ["swollen"], note: "Puffy" }, day)).toEqual({ groundedIds: [gear.batteryId] });
  expect(await state(a, gear.droneId)).toBe("ready");
  expect(await state(a, gear.batteryId)).toBe("grounded");
  await store.returnGear(a, gear.batteryId, "New battery", day);
  expect(await state(a, gear.batteryId)).toBe("ready");
});

test("a drone can only be on one flight, and a flight is logged once", async () => {
  const gear = await kit(a);
  const other = await store.addGear(a, { type: "battery", name: "B", model: "", serial: "", baseUsage: 0 });
  const tries = await Promise.allSettled([
    store.startFlight(a, { ...gear, problems: [], note: "" }, day),
    store.startFlight(a, { ...gear, batteryId: other, problems: [], note: "" }, day),
  ]);
  expect(tries.map((t) => t.status).sort()).toEqual(["fulfilled", "rejected"]);
  expect((tries.find((t) => t.status === "rejected") as PromiseRejectedResult).reason.message).toMatch("already on a flight");
  await expect(store.setRetired(a, gear.droneId, true)).rejects.toThrow("not logged yet");

  const [open] = await store.listOpenFlights(a.teamId);
  const input = { pilotId: a.id, site: "Field", flownOn: day, minutes: 5, notes: "" };
  await store.logFlight(a, open.id, input, day);
  await expect(store.logFlight(a, open.id, input, day)).rejects.toThrow("already logged");
});

test("one team cannot read or change another team's data", async () => {
  const gear = await kit(a);
  await store.addRule(a, gear.droneId, { title: "Propellers", kind: "hours", every: 600, used: 0 }, day);
  await fly(a, gear, 7);
  const started = await store.startFlight(a, { ...gear, problems: [], note: "" }, day);
  if (!("flightId" in started)) throw new Error("not started");
  const before = (await store.getGear(a.teamId, gear.droneId, day))!;
  const rule = before.rules[0].id;
  const input = { pilotId: b.id, site: "Stolen", flownOn: day, minutes: 99, notes: "" };

  expect(await store.getGear(b.teamId, gear.droneId, day)).toBeNull();
  expect(await store.getFlight(b.teamId, started.flightId)).toBeNull();
  expect(await store.listGear(b.teamId, day)).toEqual([]);
  expect(await store.listOpenFlights(b.teamId)).toEqual([]);
  expect(await store.allFlights(b.teamId)).toEqual([]);
  expect(await store.listFlights(b.teamId, 1, 25)).toMatchObject({ rows: [], totalMinutes: 0 });

  expect(await store.minutesByDay(b.teamId, "2000-01-01")).toEqual([]);
  expect(await store.totalsByPilot(b.teamId)).toEqual([]);
  expect(await store.listGearFlights(b.teamId, gear.droneId)).toEqual([]);
  expect(await store.minutesByDay(a.teamId, day)).toContainEqual({ droneId: gear.droneId, flownOn: day, minutes: 7, flights: 1 });
  expect(await store.listGearFlights(a.teamId, gear.batteryId)).toMatchObject([{ minutes: 7 }]);

  const own = await kit(b);
  const attacks = [
    () => store.editGear(b, gear.droneId, { name: "Stolen", model: "", serial: "" }),
    () => store.setRetired(b, gear.droneId, true),
    () => store.groundGear(b, gear.droneId, "no", day),
    () => store.returnGear(b, gear.droneId, "no", day),
    () => store.addRule(b, gear.droneId, { title: "x", kind: "hours", every: 1, used: 1 }, day),
    () => store.deleteRule(b, rule),
    () => store.markServiced(b, rule, day),
    () => store.startFlight(b, { ...gear, problems: [], note: "" }, day),
    () => store.startFlight(b, { ...own, batteryId: gear.batteryId, problems: ["swollen"], note: "no" }, day),
    () => store.logFlight(b, started.flightId, input, day),
    () => store.editFlight(b, started.flightId, input, day),
    () => store.deleteFlight(b, started.flightId),
  ];
  for (const attack of attacks) await expect(attack(), attack.toString()).rejects.toThrow();
  // A pilot from another team cannot be named on a flight either.
  await expect(store.logFlight(a, started.flightId, input, day)).rejects.toThrow("from your team");

  expect(await store.getGear(a.teamId, gear.droneId, day)).toEqual(before);
  expect(await store.getFlight(a.teamId, started.flightId)).toMatchObject({ minutes: null });
});

test("the database itself refuses links between teams", async () => {
  const gear = await kit(a);
  const db = await getDb();
  await expect(
    db.insert(serviceRules).values({ teamId: b.teamId, gearId: gear.droneId, title: "x", kind: "hours", every: 1, lastUsage: 0, lastOn: day }),
  ).rejects.toThrow();
  await expect(
    db.insert(flights).values({ teamId: b.teamId, pilotId: b.id, ...gear, checks: [], flownOn: day }),
  ).rejects.toThrow();
});

test("logbook pages carry the older total forward", async () => {
  const { user } = await newTeam();
  const gear = await kit(user);
  for (const minutes of [1, 2, 4, 8, 16]) await fly(user, gear, minutes);
  const page = (n: number) => store.listFlights(user.teamId, n, 2);
  expect(await page(1)).toMatchObject({ pages: 3, totalMinutes: 31, broughtForward: 7, rows: [{ minutes: 16 }, { minutes: 8 }] });
  expect(await page(3)).toMatchObject({ broughtForward: 0, rows: [{ minutes: 1 }] });
});

test("accounts: passwords, sessions, invites and removal", async () => {
  const { user: owner, token, email } = await newTeam();
  const db = await getDb();
  const [row] = await db.select().from(users).where(eq(users.id, owner.id));
  expect(row.passwordHash).not.toContain("correct horse");
  expect(await accounts.logIn(email, "correct horse")).toBe(owner.id);
  await expect(accounts.logIn(email, "wrong")).rejects.toThrow("do not match");
  await expect(accounts.logIn("nobody@example.com", "wrong")).rejects.toThrow("do not match");
  await expect(
    accounts.signUp({ name: "x", email, password: "correct horse", teamName: "x", timeZone: "UTC", invite: "" }),
  ).rejects.toThrow("already an account");

  const { inviteCode } = await accounts.getTeam(owner.teamId);
  const pilot = await newTeam(inviteCode);
  expect(pilot.user).toMatchObject({ teamId: owner.teamId, role: "pilot" });
  await expect(accounts.removePerson(pilot.user, owner.id)).rejects.toThrow("Only the person");
  await expect(accounts.renewInvite(pilot.user)).rejects.toThrow("Only the person");
  await expect(accounts.removePerson(b as typeof owner, pilot.user.id)).rejects.toThrow("not on your team");

  await accounts.removePerson(owner, pilot.user.id);
  expect(await accounts.userForToken(pilot.token)).toBeUndefined();
  await expect(accounts.logIn(pilot.email, "correct horse")).rejects.toThrow("do not match");
  await expect(newTeam(inviteCode)).rejects.toThrow("no longer works");

  await accounts.endSession(token);
  expect(await accounts.userForToken(token)).toBeUndefined();
});

test("a user with no stored password can never log in", async () => {
  expect(await checkPassword("", null)).toBe(false);
  expect(await checkPassword("x", await hashPassword("x"))).toBe(true);
});

test("rate limit refuses after the allowed tries", async () => {
  for (let i = 0; i < 3; i++) await accounts.limitTries("k", 3, 10);
  await expect(accounts.limitTries("k", 3, 10)).rejects.toThrow("Too many tries. Wait 10 minutes");
  await accounts.limitTries("other", 3, 10);
});

test("each demo is its own team with every status in it", async () => {
  const token = await accounts.createSession(await createDemo("Asia/Kolkata"));
  const user = (await accounts.userForToken(token))!;
  const other = (await accounts.userForToken(await accounts.createSession(await createDemo("UTC"))))!;
  expect(user.isDemo).toBe(true);
  expect(other.teamId).not.toBe(user.teamId);
  const gear = await store.listGear(user.teamId, store.today(user.timeZone));
  expect(Object.fromEntries(gear.map((g) => [g.name, g.status.state]))).toEqual({
    Kestrel: "ready",
    "Kestrel A": "ready",
    "Kestrel B": "soon",
    Heron: "soon",
    "Heron A": "ready",
    "Heron B": "grounded",
    Magpie: "grounded",
    "Magpie A": "ready",
    Wren: "grounded",
    "Wren A": "ready",
  });
  expect(gear.flatMap((g) => g.rules).every((r) => r.lastUsage >= 0)).toBe(true);
  expect(await accounts.findInvite((await accounts.getTeam(user.teamId)).inviteCode)).toBeUndefined();
});

test("bad input is refused at the edge", () => {
  const id = crypto.randomUUID();
  const flight = { id, pilotId: id, site: "Field", flownOn: day, minutes: "20", notes: "" };
  expect(flightSchema.safeParse(flight).success).toBe(true);
  for (const bad of [{ minutes: "" }, { minutes: "-5" }, { minutes: "2.5" }, { minutes: "601" }, { site: "  " }, { flownOn: "2026-02-30" }, { id: "1" }]) {
    expect(flightSchema.safeParse({ ...flight, ...bad }).success, JSON.stringify(bad)).toBe(false);
  }
  expect(preflightSchema.safeParse({ droneId: id, batteryId: id, checks: { props: "ok" } }).success).toBe(false);
  expect(signUpSchema.safeParse({ name: "A", email: "a@b.co", password: "short", teamName: "T" }).success).toBe(false);
  expect(addGearSchema.parse({ type: "drone", name: " K ", model: "", serial: "", used: "1.5" })).toMatchObject({ name: "K", baseUsage: 90 });
  expect(timeZone.parse("Mars/Base")).toBe("UTC");
  expect(timeZone.parse("Asia/Kolkata")).toMatch(/^Asia\//);
});

test("CSV quotes text and defuses formulas", () => {
  expect(toCsv([["Site", "Min"], ['Mill "B", east', 20], ["=1+1", 5], ["a\nb", -1]])).toBe(
    '\uFEFFSite,Min\r\n"Mill ""B"", east",20\r\n\'=1+1,5\r\n"a\nb",-1\r\n',
  );
});
