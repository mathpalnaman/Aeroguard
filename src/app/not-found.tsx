import Link from "next/link";
import { Pad } from "@/components/drone";

export default function NotFound() {
  return (
    <main className="on-tarmac grid min-h-dvh items-center gap-8 py-8 lg:grid-cols-2">
      <Pad state="grounded" className="mx-auto w-2/3 max-w-[70dvh] lg:w-5/6" />
      <div className="gutter">
        <h1 className="text-4xl">Nothing here</h1>
        <p className="mt-4 mb-7 max-w-[45ch] text-lg">The link is wrong, or this is not in your team&apos;s logbook.</p>
        <Link href="/today" className="btn">
          Go to today
        </Link>
      </div>
    </main>
  );
}
