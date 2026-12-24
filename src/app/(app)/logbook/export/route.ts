import { toCsv } from "@/lib/csv";
import { requireUser } from "@/lib/session";
import { allFlights } from "@/lib/store";

export async function GET() {
  const user = await requireUser();
  // shortcut: the whole logbook is read into memory, stream it if a team passes about 50,000 flights.
  const rows = (await allFlights(user.teamId)).map((f) => [f.flownOn, f.site ?? "", f.drone, f.battery, f.pilot, f.minutes ?? 0, f.notes]);
  return new Response(toCsv([["Date", "Place", "Drone", "Battery", "Pilot", "Minutes", "Notes"], ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rotorlog-${user.today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
