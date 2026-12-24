import { z } from "zod";
import { UserError } from "./errors";

export type FormState = { error?: string; fields?: Record<string, string> } | undefined;

/** Turns form fields into an object. A name like "checks.props" becomes { checks: { props } }. */
function toObject(form: FormData) {
  const out: Record<string, unknown> = {};
  for (const [name, value] of form) {
    const [group, key] = name.split(".");
    if (key) out[group] = { ...(out[group] as object), [key]: value };
    else out[name] = value;
  }
  return out;
}

/** Checks the input, runs the work, and turns expected problems into messages for the form. */
export async function run<S extends z.ZodType>(schema: S, form: FormData, work: (input: z.output<S>) => Promise<FormState | void>) {
  const parsed = schema.safeParse(toObject(form));
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message;
    const messages = Object.values(fields);
    return { error: messages.length === 1 ? messages[0] : "Check the marked answers.", fields };
  }
  try {
    return (await work(parsed.data)) ?? undefined;
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    throw error;
  }
}
