import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  addRuleAction,
  bringBackAction,
  deleteRuleAction,
  editGearAction,
  groundAction,
  markServicedAction,
  retireAction,
  returnAction,
} from "@/app/actions";
import { Confirm } from "@/components/confirm";
import { Field, Form, Notes, Select, Submit } from "@/components/form";
import { LogbookTable, showDate } from "@/components/logbook-table";
import { Pad } from "@/components/drone";
import { Sign, UsageBar } from "@/components/status-tag";
import { requireUser } from "@/lib/session";
import { checkRule, formatEvery, formatUsage, mostUrgent } from "@/lib/status";
import { getGear, listGearFlights } from "@/lib/store";
import { id as isId } from "@/lib/validate";

export const metadata: Metadata = { title: "Drone or battery" };

const EVENTS = { service: "Serviced", grounded: "Grounded", returned: "Back in use" };
const opener = "btn-plain w-full list-none";

export default async function GearDetail({ params }: PageProps<"/gear/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const item = isId.safeParse(id).success ? await getGear(user.teamId, id, user.today) : null;
  if (!item) notFound();
  const isDrone = item.type === "drone";
  const { state, reasons } = item.status;

  if (item.retiredAt) {
    return (
      <div className="on-tarmac grid flex-1 items-center gap-8 py-8 lg:grid-cols-2">
        <Pad type={item.type} state="ready" className="mx-auto w-full max-w-[min(38rem,60dvh)] opacity-40" />
        <div className="gutter">
          <h1 className="text-3xl wrap-anywhere">{item.name} is retired</h1>
          <p className="mt-3 mb-6 text-lg">It stays in the logbook, but nobody can fly with it.</p>
          <Form action={bringBackAction}>
            <input type="hidden" name="id" value={id} />
            <Submit>Bring it back</Submit>
          </Form>
        </div>
      </div>
    );
  }

  const flights = await listGearFlights(user.teamId, id);
  const next = mostUrgent(item.rules, item.usage, user.today);
  const facts = [
    ["In total", formatUsage(item.type, item.usage)],
    ["Model", item.model],
    ["Serial number", item.serial],
  ].filter(([, value]) => value);

  return (
    <div className="grid flex-1 lg:grid-cols-[minmax(0,40%)_1fr] 2xl:grid-cols-[minmax(0,34%)_1fr]">
      <div className="on-tarmac stand">
        <div className="gutter grid gap-6 py-7 sm:grid-cols-2 sm:items-center md:py-10 lg:sticky lg:top-0 lg:grid-cols-1">
          <Pad
            type={item.type}
            state={state}
            used={next && next.used / next.rule.every}
            spin={state === "grounded" ? "off" : "once"}
            className="mx-auto w-full max-w-60 sm:max-w-md lg:max-w-[min(32rem,48dvh)]"
          />
          <div className="min-w-0">
            <h1 className="text-3xl wrap-anywhere">{item.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Sign big state={state} label={isDrone && state === "ready" ? "Ready to fly" : undefined} />
              <div className="text-lg font-bold">
                {reasons.map((reason) => (
                  <p key={reason} className="wrap-anywhere">
                    {reason}
                  </p>
                ))}
              </div>
            </div>
            {item.groundedReason ? (
              <Form action={returnAction} className="mt-6 max-w-xl">
                <input type="hidden" name="id" value={id} />
                <Notes name="note" label="Fixed? Write what you did." required maxLength={200} />
                <Submit className="btn w-full">Put it back in use</Submit>
              </Form>
            ) : (
              isDrone &&
              state !== "grounded" && (
                <Link href={`/fly?drone=${id}`} className="btn mt-6 min-h-16 w-full max-w-xl text-lg">
                  Fly {item.name}
                </Link>
              )
            )}
            <dl className="mt-6 grid max-w-xl grid-cols-[auto_1fr] gap-x-6 gap-y-1">
              {facts.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-chalk">{label}</dt>
                  <dd className="font-bold wrap-anywhere">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      <div className="gutter grid content-start gap-x-14 gap-y-12 py-8 md:py-10 2xl:grid-cols-[1.25fr_1fr]">
      <section>
        <h2 className="text-2xl">Services</h2>
        {item.rules.length ? (
          <ul className="mt-3 border-t-3 border-ink">
            {item.rules.map((rule) => {
              const check = checkRule(rule, item.usage, user.today);
              return (
                <li key={rule.id} className="grid gap-x-8 gap-y-3 border-b border-line py-5 xl:grid-cols-[1fr_auto] xl:items-center">
                  <div>
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                      <h3 className="text-xl wrap-anywhere">{rule.title}</h3>
                      <Sign state={check.state} />
                    </div>
                    <UsageBar used={check.used} every={rule.every} state={check.state} />
                    <p className="mt-2">
                      <strong className="inline-block first-letter:uppercase">{check.text}</strong>. Every {formatEvery(rule.kind, rule.every)}, last done{" "}
                      {rule.kind === "date" ? showDate(rule.lastOn) : `at ${formatUsage(item.type, Math.max(0, rule.lastUsage))}`}.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5">
                    <Form action={markServicedAction}>
                      <input type="hidden" name="id" value={rule.id} />
                      <Submit className="btn-plain">Done today</Submit>
                    </Form>
                    <Confirm id={rule.id} action={deleteRuleAction} ask="Remove" yes="Yes, remove it" />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 max-w-[60ch] text-lg">
            Nothing to watch yet. Add what {item.name} needs, using the times in its maker&apos;s manual, and Rotorlog will tell you when it is due.
          </p>
        )}
        <details key={item.rules.length} className="mt-4" open={!item.rules.length}>
          <summary className={opener}>Add a service</summary>
          <Form action={addRuleAction} className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={id} />
            <Field className="sm:col-span-2" name="title" label="What needs doing?" hint={isDrone ? "For example: change propellers." : "For example: capacity test."} required maxLength={60} autoComplete="off" />
            <Field name="every" label="Every" type="number" inputMode="decimal" min={1} max={10000} step="any" required />
            <Select
              name="kind"
              label="Counted in"
              options={[isDrone ? ["hours", "Hours flown"] : ["cycles", "Charge cycles"], ["date", "Days"]]}
            />
            <Field className="sm:col-span-2" name="used" label="Used since it was last done" hint="In the same unit. Leave 0 if you just did it." type="number" inputMode="decimal" min={0} max={10000} step="any" defaultValue={0} required />
            <Submit className="btn sm:col-span-2">Save this service</Submit>
          </Form>
        </details>
      </section>

      <section>
        <h2 className="text-2xl">History</h2>
        {item.log.length ? (
          <ul className="mt-3 border-t-3 border-ink">
            {item.log.map((entry) => (
              <li key={entry.id} className="border-b border-line py-3.5">
                <p className="wrap-anywhere">
                  <strong>{EVENTS[entry.event]}:</strong> {entry.note}
                </p>
                <p className="text-sm text-soft">
                  {showDate(entry.onDate)}, by {entry.by}, at {formatUsage(item.type, entry.atUsage)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 border-t-3 border-ink py-4">Services and repairs will be listed here.</p>
        )}
      </section>

      <section className="2xl:col-span-2">
        <h2 className="mb-3 text-2xl">Last flights</h2>
        {flights.length ? <LogbookTable rows={flights} linked hideDrone={isDrone} /> : <p className="border-t-3 border-ink py-4">It has not flown yet.</p>}
      </section>

      <section className="grid items-start gap-3 md:grid-cols-2 2xl:col-span-2">
        <h2 className="text-2xl md:col-span-2">Change {item.name}</h2>
        {!item.groundedReason && (
          <details>
            <summary className={opener}>Ground {item.name}</summary>
            <Form action={groundAction} className="mt-3">
              <input type="hidden" name="id" value={id} />
              <Notes name="note" label="What is wrong with it?" required maxLength={200} />
              <Submit className="btn-stop">Ground it now</Submit>
            </Form>
          </details>
        )}
        <details key={`${item.name}${item.model}${item.serial}`}>
          <summary className={opener}>Edit its name and details</summary>
          <Form action={editGearAction} className="mt-3 grid gap-4">
            <input type="hidden" name="id" value={id} />
            <Field name="name" label="Name" required maxLength={40} defaultValue={item.name} />
            <Field name="model" label="Model" maxLength={80} defaultValue={item.model} />
            <Field name="serial" label="Serial number" maxLength={60} defaultValue={item.serial} />
            <Submit>Save details</Submit>
          </Form>
        </details>
        <Confirm id={id} action={retireAction} ask={`Retire ${item.name}`} yes="Yes, retire it" note="Its flights stay in the logbook. You can bring it back later." />
      </section>
      </div>
    </div>
  );
}
