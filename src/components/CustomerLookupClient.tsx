"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, PauseCircle, Search } from "lucide-react";
import type { CustomerOrderView } from "@/lib/customer-view";
import { formatDisplayDate } from "@/lib/working-days";
import { StageRail } from "./StageRail";

export function CustomerLookupClient() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<CustomerOrderView | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);

    if (!reference.trim() || !email.trim()) {
      setErrorMsg("Enter both your order reference and email address.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/customer/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: reference.trim(),
          email: email.trim(),
        }),
      });
      const json = (await response.json()) as {
        error?: string;
        order?: CustomerOrderView;
      };

      if (!response.ok || !json.order) {
        setErrorMsg(
          json.error ??
            "We couldn't find an order matching that reference and email.",
        );
        return;
      }

      setResult(json.order);
    } catch {
      setErrorMsg(
        "Unable to reach PaperTrail right now. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Track your document order
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          Enter the order reference from your confirmation email along with the email address you used to apply.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
        noValidate
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="lookup-reference"
              className="block text-sm font-medium text-slate-700"
            >
              Order reference
            </label>
            <input
              id="lookup-reference"
              type="text"
              autoComplete="off"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="PT-1001"
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus-visible:border-[var(--cobalt)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="lookup-email"
              className="block text-sm font-medium text-slate-700"
            >
              Email address
            </label>
            <input
              id="lookup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:border-[var(--cobalt)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-blue-100"
            />
          </div>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            {errorMsg}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[var(--cobalt)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--cobalt-hover)] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)]"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="h-4 w-4" aria-hidden="true" />
          )}
          Check status
        </button>
      </form>

      {result ? (
        <section
          aria-live="polite"
          className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-mono text-xs font-medium text-slate-500">
                {result.reference} · {result.serviceLabel}
              </p>
              <h2 className="mt-1 flex items-center gap-2 text-xl font-semibold text-slate-900">
                {result.isDelivered ? (
                  <CheckCircle2 className="h-5 w-5 text-green-700" aria-hidden="true" />
                ) : result.isOnHold ? (
                  <PauseCircle className="h-5 w-5 text-violet-700" aria-hidden="true" />
                ) : null}
                {result.statusLabel}
              </h2>
              <p className="mt-1.5 max-w-xl text-sm text-slate-600">
                {result.statusSummary}
              </p>
            </div>

            <div className="shrink-0 sm:text-right">
              <p className="text-xs text-slate-500">
                {result.isDelivered ? "Delivered on" : "Expected by"}
              </p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {formatDisplayDate(
                  result.isDelivered ? result.lastUpdatedDate : result.expectedDueDate,
                )}
              </p>
              {result.neededBy && !result.isDelivered ? (
                <p className="mt-1 text-xs text-slate-500">
                  Requested date: {formatDisplayDate(result.neededBy)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="pt-6">
            <StageRail
              steps={result.steps}
              stepIndex={result.stepIndex}
              isOnHold={result.isOnHold}
              isDelivered={result.isDelivered}
            />
          </div>

          <p className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
            Last updated {formatDisplayDate(result.lastUpdatedDate)}. Questions about your order? Reply to your confirmation email with reference{" "}
            <span className="font-mono font-medium text-slate-700">{result.reference}</span>.
          </p>
        </section>
      ) : null}
    </div>
  );
}
