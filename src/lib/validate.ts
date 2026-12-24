import { z } from "zod";
import { CHECKS } from "./preflight";

// Postgres text cannot hold a null byte.
const text = (max: number) =>
  z.string("Fill this in.").transform((s) => s.replaceAll("\0", "").trim()).pipe(z.string().max(max, `Keep this under ${max} letters.`));
const needed = (max: number, message: string) => text(max).pipe(z.string().min(1, message));
const whole = (min: number, max: number, message: string) =>
  z.coerce.number(message).int(message).min(min, message).max(max, message);
const day = z.iso.date("Pick a date.").refine((d) => d >= "2000-01-01", "Pick a date after the year 2000.");
export const id = z.uuid("Pick one from the list.");

const email = text(200).pipe(z.string().toLowerCase().pipe(z.email("Write a full email, like asha@example.com.")));

export const timeZone = z.string().catch("UTC").transform((zone) => {
  try {
    return new Intl.DateTimeFormat("en", { timeZone: zone || "UTC" }).resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
});

export const logInSchema = z.object({ email, password: z.string().min(1, "Write your password.").max(200, "That password is too long.") });

export const signUpSchema = z
  .object({
    name: needed(60, "Write your name."),
    email,
    password: z.string().min(10, "Use at least 10 characters.").max(200, "Use fewer than 200 characters."),
    teamName: text(60).default(""),
    invite: text(100).default(""),
    timeZone,
  })
  .refine((v) => v.invite || v.teamName, { path: ["teamName"], message: "Write a team name." });

export const gearFields = { name: needed(40, "Give it a name."), model: text(80), serial: text(60) };

export const addGearSchema = z
  .object({
    ...gearFields,
    type: z.enum(["drone", "battery"]),
    used: z.coerce.number("Write a number, or 0 if it is new.").min(0, "This cannot be less than 0.").max(20_000, "That is too high."),
  })
  .transform(({ used, ...rest }) => ({ ...rest, baseUsage: Math.round(rest.type === "drone" ? used * 60 : used) }));

export const editGearSchema = z.object({ id, ...gearFields });
export const gearNoteSchema = z.object({ id, note: needed(200, "Write a few words, so the team knows why.") });
export const idSchema = z.object({ id });

export const ruleSchema = z
  .object({
    id,
    title: needed(60, "Write what needs doing."),
    kind: z.enum(["hours", "cycles", "date"]),
    every: z.coerce.number("Write a number.").min(1, "Use 1 or more.").max(10_000, "That is too high."),
    used: z.coerce.number("Write a number, or 0.").min(0, "This cannot be less than 0.").max(10_000, "That is too high."),
  })
  .transform(({ every, used, ...rest }) => {
    const scale = rest.kind === "hours" ? 60 : 1;
    return { ...rest, every: Math.round(every * scale), used: Math.round(used * scale) };
  });

export const preflightSchema = z
  .object({
    droneId: id,
    batteryId: id,
    note: text(200).default(""),
    checks: z.object(Object.fromEntries(CHECKS.map((c) => [c.id, z.enum(["ok", "problem"])])), "Answer every check first."),
  })
  .transform(({ checks, ...rest }) => ({
    ...rest,
    problems: Object.keys(checks).filter((key) => checks[key] === "problem"),
  }))
  .refine((v) => !v.problems.length || v.note, { path: ["note"], message: "Write what is wrong, so the team can fix it." });

export const flightSchema = z.object({
  id,
  pilotId: id,
  site: needed(80, "Write where you flew."),
  flownOn: day,
  minutes: whole(1, 600, "Write whole minutes, from 1 to 600."),
  notes: text(1000),
});

export const demoSchema = z.object({ timeZone });
export const nothing = z.object({});
