"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as accounts from "@/lib/accounts";
import { createDemo } from "@/lib/demo";
import { run, type FormState } from "@/lib/form-state";
import { clientIp, requireUser, signInAs, signOut } from "@/lib/session";
import * as store from "@/lib/store";
import * as v from "@/lib/validate";

// ---- Accounts

export async function logInAction(_: FormState, form: FormData) {
  return run(v.logInSchema, form, async ({ email, password }) => {
    await accounts.limitTries(`login-ip:${await clientIp()}`, 30, 15);
    await accounts.limitTries(`login:${email}`, 10, 15);
    await signInAs(await accounts.logIn(email, password));
    redirect("/today");
  });
}

export async function signUpAction(_: FormState, form: FormData) {
  return run(v.signUpSchema, form, async (input) => {
    await accounts.limitTries(`signup:${await clientIp()}`, 10, 60);
    await signInAs(await accounts.signUp(input));
    redirect("/today");
  });
}

export async function demoAction(_: FormState, form: FormData): Promise<FormState> {
  return run(v.demoSchema, form, async ({ timeZone }) => {
    await accounts.limitTries(`demo:${await clientIp()}`, 30, 60);
    await signInAs(await createDemo(timeZone));
    redirect("/today");
  });
}

export async function logOutAction() {
  await signOut();
  redirect("/");
}

// ---- Team

export async function renewInviteAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.nothing, form, async () => {
    await accounts.renewInvite(user);
    revalidatePath("/team");
  });
}

export async function removePersonAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.idSchema, form, async ({ id }) => {
    await accounts.removePerson(user, id);
    revalidatePath("/team");
  });
}

// ---- Drones and batteries

export async function addGearAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.addGearSchema, form, async (input) => {
    redirect(`/gear/${await store.addGear(user, input)}`);
  });
}

export async function editGearAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.editGearSchema, form, async ({ id, ...input }) => {
    await store.editGear(user, id, input);
    redirect(`/gear/${id}`);
  });
}

export async function retireAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.idSchema, form, async ({ id }) => {
    await store.setRetired(user, id, true);
    redirect("/gear");
  });
}

export async function bringBackAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.idSchema, form, async ({ id }) => {
    await store.setRetired(user, id, false);
    revalidatePath(`/gear/${id}`);
  });
}

export async function groundAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.gearNoteSchema, form, async ({ id, note }) => {
    await store.groundGear(user, id, note, user.today);
    revalidatePath(`/gear/${id}`);
  });
}

export async function returnAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.gearNoteSchema, form, async ({ id, note }) => {
    await store.returnGear(user, id, note, user.today);
    revalidatePath(`/gear/${id}`);
  });
}

export async function addRuleAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.ruleSchema, form, async ({ id, ...input }) => {
    await store.addRule(user, id, input, user.today);
    redirect(`/gear/${id}`);
  });
}

export async function markServicedAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.idSchema, form, async ({ id }) => {
    await store.markServiced(user, id, user.today);
    revalidatePath("/gear", "layout");
  });
}

export async function deleteRuleAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.idSchema, form, async ({ id }) => {
    await store.deleteRule(user, id);
    revalidatePath("/gear", "layout");
  });
}

// ---- Flights

export async function startFlightAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.preflightSchema, form, async (input) => {
    const result = await store.startFlight(user, input, user.today);
    if ("flightId" in result) redirect(`/fly/${result.flightId}`);
    if (!result.groundedIds.length) return { error: "Do not take off. Nothing is wrong with the drone, so it is not grounded." };
    redirect(`/gear/${result.groundedIds[0]}`);
  });
}

export async function logFlightAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.flightSchema, form, async ({ id, ...input }) => {
    const droneId = await store.logFlight(user, id, input, user.today);
    redirect(`/today?landed=${droneId}`);
  });
}

export async function editFlightAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.flightSchema, form, async ({ id, ...input }) => {
    await store.editFlight(user, id, input, user.today);
    redirect("/logbook");
  });
}

export async function deleteFlightAction(_: FormState, form: FormData) {
  const user = await requireUser();
  return run(v.idSchema, form, async ({ id }) => {
    await store.deleteFlight(user, id);
    redirect("/today");
  });
}
