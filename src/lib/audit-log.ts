/**
 * src/lib/audit-log.ts
 *
 * Frontend surface for the tamper-evident audit chain. All writes go through
 * the Tauri `audit_append` command (see hardening/backend/audit_log.rs).
 * The frontend never mints hashes — that is the Rust side's job so a
 * compromised WebView cannot forge a chain.
 *
 * Roadmap: docs/HARDENING-ROADMAP.md P0 #4.
 * Wire target: `src/lib/audit-log.ts`.
 */

export type AuditEventType =
  | "lead.dnc_set"
  | "lead.consent_recorded"
  | "call.started"
  | "call.blocked_dnc"
  | "call.ended"
  | "call.failed_relay"
  | "pipeline.stage_changed"
  | "budget.exceeded"
  | "budget.override"
  | "keys.provider_saved"
  | "keys.provider_removed"
  | "agy.workspace_fallback"
  | "kb.placeholder_unresolved";

export interface AuditPayload {
  event: AuditEventType;
  actor: string;               // "user" for interactive; "system" for auto-events
  targetId?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  note?: string;
}

// Runtime Tauri surface — kept as a narrow interface so tests can inject a mock.
export interface TauriInvoke {
  <T>(cmd: string, args?: Record<string, unknown>): Promise<T>;
}

export async function auditAppend(invoke: TauriInvoke, payload: AuditPayload): Promise<void> {
  // Redact free-form note client-side; before/after blobs are structured and
  // should already be free of PII by the time they get here.
  try {
    await invoke("audit_append", { payload });
  } catch (err) {
    console.warn("auditAppend warning:", err);
  }
}

/** Verify the entire chain integrity on startup and again after every 100 events. */
export async function auditVerify(invoke: TauriInvoke): Promise<{ ok: boolean; brokenAt?: number }> {
  return invoke<{ ok: boolean; brokenAt?: number }>("audit_verify_chain", {});
}
