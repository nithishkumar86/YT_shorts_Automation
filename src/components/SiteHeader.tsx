import Link from "next/link";

const NAV = [
  { href: "/", label: "Today", short: "Today" },
  { href: "/days", label: "Day by day", short: "Days" },
  { href: "/about", label: "About", short: "About" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-cream/90 backdrop-blur supports-[backdrop-filter]:bg-cream/75">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:h-16 sm:px-6">
        <Link href="/" className="group flex items-center gap-2" aria-label="30 Days of Claude Code, home">
          <span
            aria-hidden="true"
            className="grid size-9 place-items-center rounded-lg bg-clay font-heading text-[15px] font-extrabold text-white shadow-sm"
          >
            30
          </span>
          <span aria-hidden="true" className="font-heading leading-none">
            <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">Days of</span>
            <span className="block text-[15px] font-extrabold tracking-tight group-hover:text-clay-dark">
              Claude Code
            </span>
          </span>
        </Link>
        <nav aria-label="Main">
          <ul className="flex items-center text-sm font-semibold">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="block rounded-full px-2.5 py-2 text-ink-soft transition-colors hover:bg-ink/5 hover:text-ink sm:px-3.5"
                >
                  <span className="sm:hidden">{item.short}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
