"use client";

import { useState } from "react";
import type { ChatTurn, ExaminerResponseBody, LogStep } from "@/types/examiner";

const STATUS_STYLES: Record<
  string,
  { label: string; badge: string; ring: string }
> = {
  definitions_issued: {
    label: "Definitions",
    badge: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
    ring: "border-sky-500/40",
  },
  accepted: {
    label: "Accepted",
    badge: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
    ring: "border-emerald-500/40",
  },
  blocked: {
    label: "Blocked",
    badge: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
    ring: "border-rose-500/50",
  },
  clarification_requested: {
    label: "Clarification needed",
    badge: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
    ring: "border-amber-500/40",
  },
  proof_complete: {
    label: "Proof complete",
    badge: "bg-violet-500/15 text-violet-300 ring-violet-500/30",
    ring: "border-violet-500/40",
  },
};

function StatusBadge({ verdict }: { verdict?: string }) {
  const style = verdict ? STATUS_STYLES[verdict] : undefined;
  if (!style) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-700/40 px-2.5 py-0.5 text-xs font-medium text-slate-300 ring-1 ring-inset ring-slate-600/50">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-slate-400" />
        Examining…
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style.badge}`}
    >
      {style.label}
    </span>
  );
}

function StepCard({ step }: { step: LogStep }) {
  const style = step.result ? STATUS_STYLES[step.result.verdict] : undefined;
  const title =
    step.kind === "definitions"
      ? "Theorem & required definitions"
      : step.isRevision
        ? `Revision of line ${step.lineNumber}`
        : `Line ${step.lineNumber}`;

  return (
    <div
      className={`rounded-lg border bg-slate-900/60 p-4 shadow-sm ${
        step.status === "error"
          ? "border-rose-500/50"
          : style?.ring ?? "border-slate-700/60"
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
        <StatusBadge verdict={step.status === "error" ? undefined : step.result?.verdict} />
      </div>

      <p className="mb-3 whitespace-pre-wrap rounded-md bg-black/30 px-3 py-2 font-mono text-sm text-slate-300">
        {step.input}
      </p>

      {step.status === "error" && (
        <p className="text-sm text-rose-300">{step.error}</p>
      )}

      {step.result && step.result.definitions.length > 0 && (
        <ul className="mb-3 space-y-2">
          {step.result.definitions.map((def, i) => (
            <li key={i} className="rounded-md bg-black/20 px-3 py-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-300/90">
                {def.name}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-300">
                {def.statement}
              </p>
            </li>
          ))}
        </ul>
      )}

      {step.result?.message && (
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
          {step.result.message}
        </p>
      )}

      {step.result?.cited_requirement && (
        <p className="mt-3 text-xs text-slate-400">
          <span className="font-semibold text-slate-300">Relevant principle:</span>{" "}
          {step.result.cited_requirement}
        </p>
      )}
    </div>
  );
}

let idCounter = 0;
function nextId() {
  idCounter += 1;
  return `step-${idCounter}`;
}

export default function Dashboard() {
  const [theorem, setTheorem] = useState("");
  const [started, setStarted] = useState(false);
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [steps, setSteps] = useState<LogStep[]>([]);
  const [lineDraft, setLineDraft] = useState("");
  const [lineCounter, setLineCounter] = useState(1);
  const [blocked, setBlocked] = useState(false);
  const [complete, setComplete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function callExaminer(nextHistory: ChatTurn[]): Promise<ExaminerResponseBody> {
    const res = await fetch("/api/examiner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theorem, history: nextHistory }),
    });
    return (await res.json()) as ExaminerResponseBody;
  }

  async function handleStart() {
    if (!theorem.trim() || loading) return;
    setFormError(null);
    setLoading(true);

    const openingMessage: ChatTurn = {
      role: "user",
      content: `Theorem to prove:\n\n${theorem.trim()}\n\nBegin the examination: state the core axiomatic definitions required before I write any proof steps.`,
    };
    const stepId = nextId();
    setSteps([{ id: stepId, kind: "definitions", input: theorem.trim(), status: "loading" }]);
    setStarted(true);

    const result = await callExaminer([openingMessage]);
    setLoading(false);

    if (result.error || !result.verdict) {
      setSteps((prev) =>
        prev.map((s) =>
          s.id === stepId ? { ...s, status: "error", error: result.error ?? "Unknown error." } : s,
        ),
      );
      return;
    }

    setHistory([
      openingMessage,
      { role: "assistant", content: JSON.stringify(result.verdict) },
    ]);
    setSteps((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, status: "done", result: result.verdict } : s)),
    );
  }

  async function handleSubmitLine() {
    if (!lineDraft.trim() || loading || complete) return;
    setFormError(null);
    setLoading(true);

    const isRevision = blocked;
    const userMessage: ChatTurn = {
      role: "user",
      content: isRevision
        ? `Revised line (correcting the previous issue): ${lineDraft.trim()}`
        : `Proof line ${lineCounter}: ${lineDraft.trim()}`,
    };

    const stepId = nextId();
    setSteps((prev) => [
      ...prev,
      {
        id: stepId,
        kind: "line",
        lineNumber: lineCounter,
        isRevision,
        input: lineDraft.trim(),
        status: "loading",
      },
    ]);

    const nextHistory = [...history, userMessage];
    const result = await callExaminer(nextHistory);
    setLoading(false);

    if (result.error || !result.verdict) {
      setSteps((prev) =>
        prev.map((s) =>
          s.id === stepId ? { ...s, status: "error", error: result.error ?? "Unknown error." } : s,
        ),
      );
      return;
    }

    setHistory([...nextHistory, { role: "assistant", content: JSON.stringify(result.verdict) }]);
    setSteps((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, status: "done", result: result.verdict } : s)),
    );
    setLineDraft("");

    if (result.verdict.verdict === "blocked" || result.verdict.verdict === "clarification_requested") {
      setBlocked(true);
    } else if (result.verdict.verdict === "proof_complete") {
      setBlocked(false);
      setComplete(true);
    } else {
      setBlocked(false);
      setLineCounter((n) => n + 1);
    }
  }

  function handleReset() {
    setTheorem("");
    setStarted(false);
    setHistory([]);
    setSteps([]);
    setLineDraft("");
    setLineCounter(1);
    setBlocked(false);
    setComplete(false);
    setFormError(null);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-slate-50">
            The Proof Architect
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            A strict, first-principles real-analysis examiner. State a theorem, receive the
            required definitions, then submit your proof one step at a time.
          </p>
        </div>
        {started && (
          <button
            onClick={handleReset}
            className="whitespace-nowrap rounded-md border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"
          >
            Start over
          </button>
        )}
      </header>

      {!started && (
        <section className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-5">
          <label htmlFor="theorem" className="mb-2 block text-sm font-medium text-slate-200">
            Theorem to prove
          </label>
          <textarea
            id="theorem"
            value={theorem}
            onChange={(e) => setTheorem(e.target.value)}
            rows={5}
            placeholder={
              "e.g. Every bounded monotone sequence of real numbers converges."
            }
            className="w-full resize-y rounded-md border border-slate-700 bg-black/30 p-3 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
          {formError && <p className="mt-2 text-sm text-rose-400">{formError}</p>}
          <button
            onClick={handleStart}
            disabled={loading || !theorem.trim()}
            className="mt-4 rounded-md bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Preparing examination…" : "Begin examination"}
          </button>
        </section>
      )}

      {started && (
        <section className="flex flex-col gap-4">
          {steps.map((step) => (
            <StepCard key={step.id} step={step} />
          ))}

          {complete ? (
            <div className="rounded-lg border border-violet-500/40 bg-violet-500/10 p-4 text-sm text-violet-200">
              The proof has been certified complete. Start a new theorem to continue.
            </div>
          ) : (
            !loading && (
              <div className="sticky bottom-4 rounded-lg border border-slate-700/60 bg-slate-900/90 p-4 shadow-lg backdrop-blur">
                <label htmlFor="line" className="mb-2 block text-sm font-medium text-slate-200">
                  {blocked ? "Revise the blocked line" : `Line ${lineCounter}`}
                </label>
                <textarea
                  id="line"
                  value={lineDraft}
                  onChange={(e) => setLineDraft(e.target.value)}
                  rows={3}
                  placeholder="Write exactly one logical step of your proof…"
                  className="w-full resize-y rounded-md border border-slate-700 bg-black/30 p-3 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
                <button
                  onClick={handleSubmitLine}
                  disabled={loading || !lineDraft.trim()}
                  className="mt-3 rounded-md bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {blocked ? "Submit revision" : "Submit line"}
                </button>
              </div>
            )
          )}
        </section>
      )}
    </main>
  );
}
