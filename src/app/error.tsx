"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="font-heading text-2xl font-extrabold">Couldn&apos;t load the Shorts</h1>
      <p className="mt-3 text-ink-soft">Something went wrong on our side. Please try again in a moment.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-6 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-cream hover:bg-ink/85"
      >
        Try again
      </button>
    </div>
  );
}
