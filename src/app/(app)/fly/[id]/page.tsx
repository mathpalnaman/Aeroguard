import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { deleteFlightAction, logFlightAction } from "@/app/actions";
import { Confirm } from "@/components/confirm";
import { FlightForm } from "@/components/flight-form";
import { getTeam } from "@/lib/accounts";
import { requireUser } from "@/lib/session";
import { getFlight, getGear } from "@/lib/store";
import { id as isId } from "@/lib/validate";

export const metadata: Metadata = { title: "Log a flight" };

export default async function OpenFlight({ params }: PageProps<"/fly/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const flight = isId.safeParse(id).success ? await getFlight(user.teamId, id) : null;
  if (!flight) notFound();
  if (flight.minutes) redirect(`/logbook/${id}`);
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
      action={logFlightAction}
      label="Save to the logbook"
      title={`${flight.drone} is in the air`}
      intro={`It is flying on ${flight.battery}. When you land, write down how it went. You can close this page and come back.`}
    >
      <Confirm id={id} action={deleteFlightAction} ask="We did not fly" yes="Cancel this flight" note="Nothing is added to the logbook." />
    </FlightForm>
  );
}
