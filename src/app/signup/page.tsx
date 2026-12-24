import type { Metadata } from "next";
import Link from "next/link";
import { signUpAction } from "@/app/actions";
import { AuthShell } from "@/components/auth-shell";
import { Field, Form, Submit, TimeZone } from "@/components/form";
import { findInvite } from "@/lib/accounts";

export const metadata: Metadata = { title: "Start a logbook" };

export default async function SignUp({ searchParams }: PageProps<"/signup">) {
  const { join } = await searchParams;
  const invite = typeof join === "string" ? join : "";
  const team = invite ? await findInvite(invite) : undefined;

  if (invite && !team) {
    return (
      <AuthShell title="This invite no longer works">
        <p className="mb-5">Ask your team for a new link, or start a logbook of your own.</p>
        <Link href="/signup" className="btn">
          Start a logbook
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={team ? `Join ${team.name}` : "Start a logbook"}>
      <Form action={signUpAction} className="grid gap-4">
        <TimeZone />
        <input type="hidden" name="invite" value={invite} />
        {!team && <Field name="teamName" label="Team name" autoComplete="organization" required maxLength={60} />}
        <Field name="name" label="Your name" hint="It goes next to your flights." autoComplete="name" required maxLength={60} />
        <Field name="email" label="Email" type="email" autoComplete="email" required maxLength={200} />
        <Field
          name="password"
          label="Password"
          hint="At least 10 characters. Keep it safe: it cannot be reset yet."
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={200}
        />
        <Submit className="btn w-full">{team ? "Join the team" : "Start the logbook"}</Submit>
      </Form>
      <p className="mt-6 border-t border-line pt-5">
        Already have one?{" "}
        <Link href="/login" className="link">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
