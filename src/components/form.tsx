"use client";

import { createContext, startTransition, use, useActionState, useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import type { FormState } from "@/lib/form-state";

const FormContext = createContext<{ state: FormState; pending: boolean }>({ state: undefined, pending: false });

export type Action = (state: FormState, form: FormData) => Promise<FormState>;

export function Form({ action, children, ...props }: Omit<ComponentProps<"form">, "action"> & { action: Action }) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.fields) ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  return (
    <form
      {...props}
      ref={ref}
      action={dispatch}
      onSubmit={(event) => {
        // React empties a form after its action runs, even when the action returns an error.
        // Sending it ourselves keeps what the pilot typed. Without JavaScript, `action` still works.
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => dispatch(form));
      }}
    >
      <FormContext value={{ state, pending }}>
        {children}
        <p role="alert" className={state?.error ? "sign-in mt-3 rounded-sm bg-grounded px-4 py-3 font-bold text-white" : ""}>
          {state?.error}
        </p>
      </FormContext>
    </form>
  );
}

export function useField(name: string) {
  const id = useId();
  const error = use(FormContext).state?.fields?.[name];
  return { id, error, described: { "aria-invalid": error ? true : undefined, "aria-describedby": `${id}-note` } };
}

type FieldProps = { name: string; label: string; hint?: string; className?: string };

function Wrap({ id, label, hint, error, className, children }: FieldProps & { id: string; error?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-bold">
        {label}
      </label>
      {children}
      <p id={`${id}-note`} className={`mt-1 text-sm ${error ? "font-bold text-grounded" : "text-soft"}`}>
        {error ?? hint}
      </p>
    </div>
  );
}

export function Field({ label, hint, className, ...input }: FieldProps & ComponentProps<"input">) {
  const { id, error, described } = useField(input.name);
  return (
    <Wrap {...{ id, label, hint, error, className, name: input.name }}>
      <input id={id} className="input" {...described} {...input} />
    </Wrap>
  );
}

export function Notes({ label, hint, className, ...input }: FieldProps & ComponentProps<"textarea">) {
  const { id, error, described } = useField(input.name);
  return (
    <Wrap {...{ id, label, hint, error, className, name: input.name }}>
      <textarea id={id} rows={3} className="input" {...described} {...input} />
    </Wrap>
  );
}

export function Select({ label, hint, className, options, ...input }: FieldProps & ComponentProps<"select"> & { options: [string, string][] }) {
  const { id, error, described } = useField(input.name);
  return (
    <Wrap {...{ id, label, hint, error, className, name: input.name }}>
      <select id={id} className="input" {...described} {...input}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </Wrap>
  );
}

export function Submit({ children, className = "btn", ...props }: ComponentProps<"button">) {
  const { pending } = use(FormContext);
  return (
    <button type="submit" className={className} disabled={pending} {...props}>
      {pending ? "One moment…" : children}
    </button>
  );
}

/** Fills in the browser's time zone, so due dates turn over at the team's own midnight. */
export function TimeZone() {
  return (
    <input
      type="hidden"
      name="timeZone"
      defaultValue="UTC"
      ref={(input) => {
        if (input) input.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
      }}
    />
  );
}
