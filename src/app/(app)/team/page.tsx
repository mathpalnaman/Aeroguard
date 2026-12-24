import type { Metadata } from "next";
import { headers } from "next/headers";
import { logOutAction, removePersonAction, renewInviteAction } from "@/app/actions";
import { Confirm } from "@/components/confirm";
import { Windsock } from "@/components/drone";
import { CopyLink } from "@/components/copy-link";
import { Form, Submit } from "@/components/form";
import { getTeam } from "@/lib/accounts";
import { requireUser } from "@/lib/session";
import { formatMinutes } from "@/lib/status";
import { totalsByPilot } from "@/lib/store";

export const metadata: Metadata = { title: "Team" };

export default async function Team() {
  const user = await requireUser();
  const [team, head, totals] = await Promise.all([getTeam(user.teamId), headers(), totalsByPilot(user.teamId)]);
  const origin = `${head.get("x-forwarded-proto") ?? "http"}://${head.get("host")}`;
  const owner = user.role === "owner";

  return (
    <div className="grid flex-1 lg:grid-cols-[1fr_minmax(0,40%)]">
      <div className="gutter py-7 md:py-10">
        <h1 className="text-3xl wrap-anywhere">{team.name}</h1>
        <ul className="mt-6 border-t-3 border-ink">
          {team.people.map((person) => {
            const flown = totals.find((t) => t.pilotId === person.id);
            return (
              <li key={person.id} className="grid items-baseline gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[1fr_auto]">
                <div>
                  <h2 className="text-xl wrap-anywhere">
                    {person.name}
                    {person.id === user.id && " (you)"}
                  </h2>
                  <p className="wrap-anywhere text-soft">{[person.role === "owner" ? "Made this team" : "Pilot", person.email].filter(Boolean).join(", ")}</p>
                </div>
                <p className="sm:text-right">
                  <span className="mr-2 font-head text-xl font-bold sm:mr-0 sm:block">{formatMinutes(flown?.minutes ?? 0)}</span>
                  {flown?.flights ?? 0} {flown?.flights === 1 ? "flight" : "flights"}
                </p>
                {owner && person.id !== user.id && (
                  <div className="sm:col-span-2">
                    <Confirm
                      id={person.id}
                      action={removePersonAction}
                      ask={`Remove ${person.name}`}
                      yes="Yes, remove them"
                      note="They are logged out right away and the invite link changes. Their flights and name stay in the logbook."
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="gutter relative flex flex-col items-start gap-8 overflow-hidden bg-sky pt-8 pb-10 md:pt-10">
        <section className="w-full">
          <h2 className="text-2xl">Invite a pilot</h2>
        {user.isDemo ? (
          <p className="mt-2">You can invite people once you have your own logbook. This sample team is only for you.</p>
        ) : (
          <>
            <p className="mt-2 mb-4">Send this link to your pilots. Anyone who has it can join and see everything your team logs.</p>
            <CopyLink key={team.inviteCode} url={`${origin}/signup?join=${team.inviteCode}`} />
            {owner && (
              <Form action={renewInviteAction} className="mt-3">
                <Submit className="link min-h-11">Make a new link and stop the old one</Submit>
              </Form>
            )}
          </>
        )}
        </section>
        <form action={logOutAction} >
          <button className="btn-plain">Log out</button>
        </form>
        <Windsock className="mt-auto -mb-10 hidden w-3/5 max-w-md self-end text-tarmac lg:block" />
      </div>
    </div>
  );
}
