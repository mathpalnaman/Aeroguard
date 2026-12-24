import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const teamId = () =>
  uuid("team_id")
    .notNull()
    .references(() => teams.id, { onDelete: "cascade" });

export const teams = pgTable("teams", {
  id: id(),
  name: text("name").notNull(),
  // Due dates turn over at midnight where the team flies, not at midnight UTC.
  timeZone: text("time_zone").notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: createdAt(),
});

export const users = pgTable(
  "users",
  {
    id: id(),
    teamId: teamId(),
    name: text("name").notNull(),
    // Null for sample pilots and for people removed from a team: the logbook keeps
    // their name, but nobody can sign in as them and the email is free to use again.
    email: text("email").unique(),
    passwordHash: text("password_hash"),
    role: text("role", { enum: ["owner", "pilot"] }).notNull(),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [unique("users_id_team").on(t.id, t.teamId), index("users_team").on(t.teamId)],
);

export const sessions = pgTable(
  "sessions",
  {
    // SHA-256 of the cookie value, so a leaked table cannot be used to sign in.
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_user").on(t.userId)],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  hits: integer("hits").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});

export const gearType = pgEnum("gear_type", ["drone", "battery"]);

/** Drones and batteries. Both have a usage counter, a ground flag and service rules. */
export const gear = pgTable(
  "gear",
  {
    id: id(),
    teamId: teamId(),
    type: gearType("type").notNull(),
    name: text("name").notNull(),
    model: text("model").notNull().default(""),
    serial: text("serial").notNull().default(""),
    // Use before Rotorlog: minutes for a drone, cycles for a battery.
    baseUsage: integer("base_usage").notNull().default(0),
    groundedReason: text("grounded_reason"),
    retiredAt: timestamp("retired_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [unique("gear_id_team").on(t.id, t.teamId), index("gear_team").on(t.teamId)],
);

export const serviceRules = pgTable(
  "service_rules",
  {
    id: id(),
    teamId: teamId(),
    gearId: uuid("gear_id").notNull(),
    title: text("title").notNull(),
    kind: text("kind", { enum: ["hours", "cycles", "date"] }).notNull(),
    // Minutes, cycles or days, depending on kind.
    every: integer("every").notNull(),
    lastUsage: integer("last_usage").notNull(),
    lastOn: date("last_on").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    // The pair (gear, team) must match, so the database itself refuses cross-team links.
    foreignKey({ columns: [t.gearId, t.teamId], foreignColumns: [gear.id, gear.teamId] }).onDelete("cascade"),
    index("service_rules_gear").on(t.gearId),
    check("service_rules_every", sql`${t.every} > 0`),
  ],
);

/** What happened to a drone or battery, apart from flights. */
export const gearLog = pgTable(
  "gear_log",
  {
    id: id(),
    teamId: teamId(),
    gearId: uuid("gear_id").notNull(),
    byId: uuid("by_id").notNull(),
    event: text("event", { enum: ["service", "grounded", "returned"] }).notNull(),
    note: text("note").notNull(),
    onDate: date("on_date").notNull(),
    atUsage: integer("at_usage").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({ columns: [t.gearId, t.teamId], foreignColumns: [gear.id, gear.teamId] }).onDelete("cascade"),
    foreignKey({ columns: [t.byId, t.teamId], foreignColumns: [users.id, users.teamId] }).onDelete("cascade"),
    index("gear_log_gear").on(t.gearId),
  ],
);

/** A row starts when the preflight checks pass and is finished by logging the minutes. */
export const flights = pgTable(
  "flights",
  {
    id: id(),
    teamId: teamId(),
    pilotId: uuid("pilot_id").notNull(),
    droneId: uuid("drone_id").notNull(),
    batteryId: uuid("battery_id").notNull(),
    checks: jsonb("checks").$type<string[]>().notNull(),
    flownOn: date("flown_on").notNull(),
    site: text("site"),
    minutes: integer("minutes"),
    notes: text("notes").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({ columns: [t.pilotId, t.teamId], foreignColumns: [users.id, users.teamId] }).onDelete("cascade"),
    foreignKey({ columns: [t.droneId, t.teamId], foreignColumns: [gear.id, gear.teamId] }).onDelete("cascade"),
    foreignKey({ columns: [t.batteryId, t.teamId], foreignColumns: [gear.id, gear.teamId] }).onDelete("cascade"),
    index("flights_team_date").on(t.teamId, t.flownOn),
    index("flights_drone").on(t.droneId),
    index("flights_battery").on(t.batteryId),
    // One flight in the air per drone and per battery, even if two pilots tap at once.
    uniqueIndex("flights_drone_open").on(t.droneId).where(sql`${t.minutes} is null`),
    uniqueIndex("flights_battery_open").on(t.batteryId).where(sql`${t.minutes} is null`),
    check("flights_logged", sql`(${t.minutes} is null) = (${t.site} is null) and (${t.minutes} is null or ${t.minutes} > 0)`),
  ],
);
