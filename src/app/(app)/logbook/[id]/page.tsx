import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { deleteFlightAction, editFlightAction } from "@/app/actions";
import { Confirm } from "@/components/confirm";
import { FlightForm } from "@/components/flight-form";
import { Icon } from "@/components/icons";
import { showDate } from "@/components/logbook-table";
import { getTeam } from "@/lib/accounts";
import { requireUser } from "@/lib/session";
import { getFlight, getGear } from "@/lib/store";
import { id as isId } from "@/lib/validate";

export const metadata: Metadata = { title: "Flight" };

export default async function LoggedFlight({ params }: PageProps<"/logbook/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const flight = isId.safeParse(id).success ? await getFlight(user.teamId, id) : null;
  if (!flight) notFound();
  if (!flight.minutes) redirect(`/fly/${id}`);
  const [{ people }, drone, battery] = await Promise.all([
    getTeam(user.teamId),
    getGear(user.teamId, flight.droneId, user.today),
    getGear(user.teamId, flight.batteryId, user.today),
  ]);
  if (!drone || !battery) notFound();

  return (
    <FlightForm
      {...{ flight, drone, battery, people }}
      today={user.today}
      action={editFlightAction}
      label="Save changes"
      title={`${flight.drone}, ${showDate(flight.flownOn)}`}
      intro={`Flown on ${flight.battery}. Fix a mistake here and the hours and cycles follow.`}
    >
      <details>
        <summary className="inline-flex min-h-11 items-center">
          <span className="link">See the {flight.checks.length} preflight checks</span>
        </summary>
        <ul className="mt-1 mb-3 grid gap-x-8 border-t border-line xl:grid-cols-2">
          {flight.checks.map((check) => (
            <li key={check} className="flex gap-2 border-b border-line py-2.5">
              <Icon name="tick" className="size-6 text-ready" /> {check}
            </li>
          ))}
        </ul>
      </details>
      <Confirm id={id} action={deleteFlightAction} ask="Delete this flight" yes="Yes, delete it" note="Its time and battery cycle are taken off the totals. This cannot be undone." />
    </FlightForm>
  );
}
