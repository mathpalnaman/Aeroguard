import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { TryIt } from "./try-it";
import { Wordmark } from "./wordmark";

export async function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  const user = await currentUser();
  if (user && !user.isDemo) redirect("/today");
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="gutter flex flex-col bg-sky py-3 lg:py-5">
        <header>
          <Wordmark />
        </header>
        <main className="my-auto w-full py-8 lg:px-[8%]">
          <h1 className="mb-7 text-3xl">{title}</h1>
          {children}
        </main>
      </div>
      <aside aria-label="Try a sample drone" className="on-tarmac gutter hidden items-center overflow-hidden py-10 lg:flex">
        <TryIt />
      </aside>
    </div>
  );
}
