import { AppHeader } from "@/components/AppHeader";
import { CustomerLookupClient } from "@/components/CustomerLookupClient";

export default function TrackOrderPage() {
  return (
    <div className="min-h-screen bg-[var(--paper)]">
      <AppHeader active="track" />
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        <CustomerLookupClient />
      </main>
    </div>
  );
}
