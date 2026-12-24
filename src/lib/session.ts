import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, endSession, SESSION_DAYS, userForToken } from "./accounts";
import { today } from "./store";

const COOKIE = "rotorlog_session";

export const currentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? userForToken(token) : undefined;
});

/** Every page and action behind the login starts here. */
export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return { ...user, today: today(user.timeZone) };
}

export async function signInAs(userId: string) {
  (await cookies()).set(COOKIE, await createSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await endSession(token);
  jar.delete(COOKIE);
}

// shortcut: trusts x-forwarded-for, which Vercel sets itself. Behind another proxy, make sure it does the same.
export const clientIp = async () => (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
