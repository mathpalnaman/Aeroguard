import Link from "next/link";
import { Blank } from "@/components/blank";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-1 flex-col">
      <Blank title="Nothing here" text="The link is wrong, or this is not in your team's logbook." state="grounded">
        <Link href="/today" className="btn">
          Go to today
        </Link>
      </Blank>
    </main>
  );
}
