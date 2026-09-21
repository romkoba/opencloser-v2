/**
 * src/features/voice/lib/ics-download.ts
 *
 * Browser helper — trigger a file download of the .ics text produced by
 * `next-step-ics.buildIcs`. Kept separate from the pure builder so unit
 * tests do not need `URL.createObjectURL` shims.
 *
 * Roadmap: docs/HARDENING-ROADMAP.md P1 #11.
 * Wire target: `src/features/voice/lib/ics-download.ts`.
 */

export function downloadIcs(icsText: string, suggestedFilename = "opencloser-next-step.ics"): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("downloadIcs requires a browser/WebView context");
  }
  const blob = new Blob([icsText], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = suggestedFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Revoke on the next tick so Safari/Webview has time to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
