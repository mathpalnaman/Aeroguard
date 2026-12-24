import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits, sessions, teams, users } from "@/db/schema";
import { isDuplicate, UserError } from "./errors";
import { checkPassword, hashPassword } from "./password";

export const SESSION_DAYS = 30;
const code = (bytes: number) => randomBytes(bytes).toString("base64url");
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** Counts a try and refuses once there are too many. Kept in Postgres so every server shares the count. */
export async function limitTries(key: string, max: number, minutes: number) {
  const db = await getDb();
  const resetAt = new Date(Date.now() + minutes * 60_000);
  await db.delete(rateLimits).where(lt(rateLimits.resetAt, new Date()));
  const [row] = await db
    .insert(rateLimits)
    .values({ key, hits: 1, resetAt })
    .onConflictDoUpdate({ target: rateLimits.key, set: { hits: sql`${rateLimits.hits} + 1` } })
    .returning();
  if (row.hits > max) {
    const wait = Math.max(1, Math.ceil((row.resetAt.getTime() - Date.now()) / 60_000));
    throw new UserError(`Too many tries. Wait ${wait} minute${wait === 1 ? "" : "s"}, then try again.`);
  }
}

export async function createSession(userId: string) {
  const db = await getDb();
  const token = code(32);
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({
    tokenHash: sha256(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000),
  });
  return token;
}

export async function endSession(token: string) {
  const db = await getDb();
  await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
}

export async function userForToken(token: string) {
  const db = await getDb();
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      role: users.role,
      teamId: users.teamId,
      teamName: teams.name,
      timeZone: teams.timeZone,
      isDemo: teams.isDemo,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(teams, eq(teams.id, users.teamId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date()), isNull(users.removedAt)));
  return user;
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof userForToken>>>;

export async function findInvite(inviteCode: string) {
  const db = await getDb();
  const [team] = await db
    .select({ id: teams.id, name: teams.name })
    .from(teams)
    .where(and(eq(teams.inviteCode, inviteCode), eq(teams.isDemo, false)));
  return team;
}

export async function signUp(input: {
  name: string;
  email: string;
  password: string;
  teamName: string;
  timeZone: string;
  invite: string;
}) {
  const db = await getDb();
  const passwordHash = await hashPassword(input.password);
  const { name, email } = input;
  const invited = input.invite ? await findInvite(input.invite) : undefined;
  if (input.invite && !invited) throw new UserError("This invite link no longer works. Ask your team for a new one.");

  try {
    return await db.transaction(async (tx) => {
      const team =
        invited ??
        (
          await tx
            .insert(teams)
            .values({ name: input.teamName, timeZone: input.timeZone, inviteCode: code(18) })
            .returning({ id: teams.id })
        )[0];
      const [user] = await tx
        .insert(users)
        .values({ teamId: team.id, name, email, passwordHash, role: invited ? "pilot" : "owner" })
        .returning({ id: users.id });
      return user.id;
    });
  } catch (error) {
    if (isDuplicate(error)) throw new UserError("There is already an account with this email. Log in instead.");
    throw error;
  }
}

export async function logIn(email: string, password: string) {
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!(await checkPassword(password, user?.passwordHash)) || !user) {
    throw new UserError("That email and password do not match.");
  }
  return user.id;
}

export async function getTeam(teamId: string) {
  const db = await getDb();
  const [team] = await db.select().from(teams).where(eq(teams.id, teamId));
  const people = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(and(eq(users.teamId, teamId), isNull(users.removedAt)))
    .orderBy(users.role, users.createdAt, users.name);
  return { ...team, people };
}

function ownerOnly(user: CurrentUser) {
  if (user.role !== "owner") throw new UserError("Only the person who made the team can do this.");
}

export async function renewInvite(user: CurrentUser) {
  ownerOnly(user);
  const db = await getDb();
  await db.update(teams).set({ inviteCode: code(18) }).where(eq(teams.id, user.teamId));
}

export async function removePerson(user: CurrentUser, personId: string) {
  ownerOnly(user);
  if (personId === user.id) throw new UserError("You cannot remove yourself.");
  const db = await getDb();
  await db.transaction(async (tx) => {
    const removed = await tx
      .update(users)
      .set({ email: null, passwordHash: null, removedAt: new Date() })
      .where(and(eq(users.id, personId), eq(users.teamId, user.teamId)))
      .returning({ id: users.id });
    if (!removed.length) throw new UserError("That person is not on your team.");
    await tx.delete(sessions).where(eq(sessions.userId, personId));
    // Otherwise they could walk back in with the old link.
    await tx.update(teams).set({ inviteCode: code(18) }).where(eq(teams.id, user.teamId));
  });
}
