"use client";

import { Camera, Search, Undo2, Wifi } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { useSession } from "@/lib/auth/session";
import { signal } from "@/lib/hooks/signal";
import { useQrScanner } from "@/lib/hooks/use-qr-scanner";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { formatTime } from "@/lib/format";
import { findCategory } from "@/lib/mock/data";
import { useGate } from "@/lib/data/gate";
import { hasSupabase } from "@/lib/supabase/env";
import { previewWrongEventCode, gateCapacity } from "@/lib/mock/organizer";
import { countCheckedIn, type ScanResult } from "@/lib/tickets/check-in";
import { ScanResultScreen } from "./scan-result";

/**
 * TIX-2 and TIX-3: scan a ticket QR and get a green or red answer at once. The check runs on the
 * list held on the phone, so it works with no network; scans sync later (step 4).
 */
export function GateScanner({ eventId }: { eventId: string }) {
  useWakeLock();
  const { session } = useSession();
  const gate = useGate(eventId);
  const tickets = gate.tickets;
  const [result, setResult] = useState<ScanResult | null>(null);
  const [code, setCode] = useState("");
  const by = session?.name ?? "Gate";
  const { checkedIn, total } = countCheckedIn(tickets);

  const check = useCallback(
    async (input: string) => {
      if (!input.trim()) return;
      setCode("");
      const next = await gate.scan(input, by);
      signal(next.kind === "valid" ? "ok" : "bad");
      setResult(next);
    },
    [by, gate],
  );

  // A scan that arrives while a result is showing is ignored, so one ticket is read once.
  const resultOpen = useRef(false);
  useEffect(() => {
    resultOpen.current = result !== null;
  }, [result]);
  const onCamera = useCallback((value: string) => !resultOpen.current && check(value), [check]);
  const [cameraState, startCamera, videoRef] = useQrScanner(onCamera);

  const recent = tickets
    .filter((t) => t.checkedInAt)
    .sort((a, b) => b.checkedInAt!.localeCompare(a.checkedInAt!))
    .slice(0, 5);
  const nextUnchecked = tickets.find((t) => t.approved && !t.checkedInAt);
  const last = recent[0];

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="display-title text-4xl">{gateCapacity}</h1>
          <p className="text-muted text-xs" aria-live="polite">
            {checkedIn} of {total} checked in
          </p>
        </div>
        <Pill tone="success">
          <Wifi aria-hidden className="size-3.5" />
          {hasSupabase ? "Live check-in" : "Offline list ready"} · {total} tickets
        </Pill>
      </div>

      <div className="rounded-card bg-surface relative mx-auto grid aspect-square w-full max-w-md place-items-center overflow-hidden border">
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label="Camera"
          className={cameraState === "on" ? "absolute inset-0 size-full object-cover" : "hidden"}
        />
        {(
          [
            "left-4 top-4 border-l-4 border-t-4",
            "right-4 top-4 border-r-4 border-t-4",
            "bottom-4 left-4 border-b-4 border-l-4",
            "bottom-4 right-4 border-b-4 border-r-4",
          ] as const
        ).map((corner) => (
          <i
            key={corner}
            aria-hidden
            className={`border-primary absolute size-9 rounded-sm ${corner}`}
          />
        ))}
        {cameraState === "on" ? (
          <span aria-hidden className="bg-primary absolute inset-x-8 h-0.5 animate-pulse" />
        ) : (
          <div className="flex flex-col items-center gap-2 px-8 text-center">
            <Camera aria-hidden className="text-muted size-8" />
            {cameraState === "denied" && (
              <p className="text-danger text-[13px]" role="alert">
                The camera is blocked. Allow it in the browser settings, or type the code below.
              </p>
            )}
            {cameraState === "unsupported" && (
              <p className="text-warning text-[13px]" role="alert">
                This browser cannot read QR codes yet. Type the code below.
              </p>
            )}
            <Button size="sm" onClick={startCamera} disabled={cameraState === "starting"}>
              {cameraState === "starting" ? "Starting…" : "Start camera"}
            </Button>
          </div>
        )}
        <p className="absolute inset-x-0 bottom-5 text-center text-[13px] font-semibold drop-shadow">
          Point at the ticket QR
        </p>
      </div>

      <form
        method="post"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          check(code);
        }}
        className="flex items-end gap-2"
      >
        <div className="min-w-0 flex-1">
          <Field
            label="Ticket code or name"
            placeholder="BK-WC26-0042 or Raze"
            autoCapitalize="characters"
            autoComplete="off"
            icon={<Search aria-hidden className="size-4.5" />}
            value={code}
            onChange={(change) => setCode(change.target.value)}
          />
        </div>
        <Button type="submit" className="h-13" disabled={!code.trim() || !gate.ready}>
          {gate.ready ? "Check" : "Loading…"}
        </Button>
      </form>

      {last && (
        <p className="text-muted flex items-center gap-2 text-xs">
          <i aria-hidden className="bg-success size-2 rounded-full" />
          Last: {last.name} · {last.categoryName ?? findCategory(last.categoryId)?.name} ·{" "}
          {formatTime(last.checkedInAt!)}
        </p>
      )}

      <section aria-label="Recent check-ins">
        <h2 className="display-name mb-1.5 text-lg">Recent check-ins</h2>
        <ul className="flex flex-col gap-1.5">
          {recent.map((t) => (
            <li
              key={t.code}
              className="rounded-control bg-surface flex min-h-14 items-center gap-3 border px-4"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{t.name}</span>
                <span className="text-muted block text-[11px]">
                  {t.code} · {formatTime(t.checkedInAt!)}
                </span>
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void gate.undo(t.code).then((failure) => failure && toast(failure))}
                aria-label={`Undo check-in for ${t.name}`}
              >
                <Undo2 aria-hidden className="size-4" />
                Undo
              </Button>
            </li>
          ))}
        </ul>
      </section>

      {!hasSupabase && (
        <div className="border-warning flex flex-col gap-2 rounded-2xl border border-dashed p-3.5">
          <p className="text-warning text-xs font-semibold">
            Preview only: try the results without a ticket
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={!nextUnchecked}
              onClick={() => nextUnchecked && check(nextUnchecked.code)}
            >
              Valid ticket
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!last}
              onClick={() => last && check(last.code)}
            >
              Scan last again
            </Button>
            <Button variant="secondary" size="sm" onClick={() => check("BK-WC26-0074")}>
              Not approved
            </Button>
            <Button variant="secondary" size="sm" onClick={() => check(previewWrongEventCode)}>
              Wrong event
            </Button>
            <Button variant="secondary" size="sm" onClick={() => check("hello")}>
              Invalid code
            </Button>
          </div>
        </div>
      )}

      {result && (
        <ScanResultScreen result={result} gate={gateCapacity} onClose={() => setResult(null)} />
      )}
    </div>
  );
}
