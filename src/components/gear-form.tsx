"use client";

import { useState } from "react";
import { addGearAction } from "@/app/actions";
import type { GearType } from "@/lib/status";
import { Pad } from "./drone";
import { Field, Form, Submit } from "./form";

/** The name is painted on the stand while you type it. */
export function GearForm({ type }: { type: GearType }) {
  const [name, setName] = useState("");
  const drone = type === "drone";
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <div className="gutter py-7 md:py-10">
        <h1 className="text-3xl">Add a {type}</h1>
        <Form action={addGearAction} className="mt-7 grid gap-x-6 gap-y-5 sm:grid-cols-2">
          <input type="hidden" name="type" value={type} />
          <Field className="sm:col-span-2" name="name" label="Name" hint={drone ? "What your team calls it." : "Write the same name on the battery itself."} required maxLength={40} autoComplete="off" onChange={(e) => setName(e.target.value)} />
          <Field name="model" label="Model, if you want" maxLength={80} autoComplete="off" />
          <Field name="serial" label="Serial number, if you want" maxLength={60} autoComplete="off" />
          <Field className="sm:col-span-2" name="used" label={drone ? "Hours flown so far" : "Charge cycles so far"} hint="Leave 0 if it is new." type="number" inputMode="decimal" min={0} max={20000} step={drone ? "any" : 1} defaultValue={0} required />
          <Submit className="btn min-h-16 text-lg sm:col-span-2">Add this {type}</Submit>
        </Form>
      </div>
      <div className="on-tarmac order-first flex items-center justify-center gap-6 px-4 py-5 lg:order-none lg:flex-col lg:py-10" aria-hidden>
        <Pad type={type} state="ready" spin="once" className="w-32 lg:w-[min(34rem,58dvh)]" />
        <p className={`max-w-full font-head text-2xl font-bold wrap-anywhere lg:text-3xl ${name ? "" : "text-chalk"}`}>{name || "Its name"}</p>
      </div>
    </div>
  );
}
