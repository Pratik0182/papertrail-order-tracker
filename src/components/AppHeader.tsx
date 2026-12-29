import Link from "next/link";
import { CalendarDays, FileText } from "lucide-react";
import { formatDisplayDate } from "@/lib/working-days";

interface AppHeaderProps {
  appToday?: string;
  active: "ops" | "track";
}

export function AppHeader({ appToday, active }: AppHeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--cobalt)] text-white">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>PaperTrail</span>
          </Link>
          {appToday ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
              title="Simulated current date configured in src/lib/config.ts"
            >
              <CalendarDays className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              Today: {formatDisplayDate(appToday)}
            </span>
          ) : null}
        </div>

        <nav aria-label="Primary navigation" className="flex items-center gap-1.5">
          <Link
            href="/"
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)] ${
              active === "ops"
                ? "bg-slate-900 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            Operations
          </Link>
          <Link
            href="/track"
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)] ${
              active === "track"
                ? "bg-slate-900 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            Customer portal
          </Link>
        </nav>
      </div>
    </header>
  );
}
