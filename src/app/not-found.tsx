import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="font-heading text-6xl font-extrabold text-ink/15">404</p>
      <h1 className="mt-4 font-heading text-2xl font-extrabold">This Short isn&apos;t here</h1>
      <p className="mt-3 text-ink-soft">It may not be published yet, or the link is wrong.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/" className="rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-cream hover:bg-ink/85">
          Today&apos;s Short
        </Link>
        <Link
          href="/days"
          className="rounded-full border border-ink/20 px-5 py-2.5 text-sm font-bold hover:bg-ink/5"
        >
          All days
        </Link>
      </div>
    </div>
  );
}
