import type { Metadata } from "next";
import Link from "next/link";
import { logInAction } from "@/app/actions";
import { AuthShell } from "@/components/auth-shell";
import { DemoButton } from "@/components/demo-button";
import { Field, Form, Submit } from "@/components/form";

export const metadata: Metadata = { title: "Log in" };

export default function LogIn() {
  return (
    <AuthShell title="Open your logbook">
      <Form action={logInAction} className="grid gap-4">
        <Field name="email" label="Email" type="email" autoComplete="email" required maxLength={200} />
        <Field name="password" label="Password" type="password" autoComplete="current-password" required maxLength={200} />
        <Submit className="btn w-full">Log in</Submit>
      </Form>
      <p className="mt-6 mb-3 border-t border-line pt-5">
        New here?{" "}
        <Link href="/signup" className="link">
          Start a logbook
        </Link>{" "}
        or look around first.
      </p>
      <DemoButton className="btn-plain w-full" />
    </AuthShell>
  );
}
