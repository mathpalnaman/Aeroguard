import Link from "next/link";
import { Nav } from "@/components/nav";
import { Wordmark } from "@/components/wordmark";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="flex min-h-dvh flex-col pb-16 md:pb-0">
      <header className="on-tarmac gutter flex items-center gap-4 bg-deep md:min-h-18 md:gap-8">
        <Wordmark href="/today" />
        <Nav />
        <p className="ml-auto truncate font-bold">{user.teamName}</p>
      </header>
      {user.isDemo && (
        <aside aria-label="Sample data" className="gutter bg-soon py-2.5">
          This is all sample data, deleted after a day.{" "}
          <Link href="/signup" className="font-bold underline decoration-2 underline-offset-4">
            Start your own logbook
          </Link>
        </aside>
      )}
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
