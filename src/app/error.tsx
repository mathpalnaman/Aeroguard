"use client";

export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="on-tarmac gutter flex min-h-dvh flex-1 flex-col items-start justify-center py-10">
      <h1 className="text-3xl">Something broke on our side</h1>
      <p className="mt-3 mb-6 text-lg">Your last change may not be saved. Try again, then check the logbook.</p>
      <button type="button" className="btn" onClick={retry}>
        Try again
      </button>
    </main>
  );
}
