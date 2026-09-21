//! compliance-core — pure-logic compliance gate for OpenCloser.
//!
//! Roadmap: `docs/HARDENING-ROADMAP.md` P0 #1 (extract testable logic out of
//! the app crate so we can run `cargo test` on `windows-gnu` without hitting
//! the PE export-ordinal ceiling — see `project/AGENTS.md` L97-99).
//!
//! Wire target: `src-tauri/crates/compliance-core/`.
//!
//! The functions here are pure and take primitive / owned values. The Tauri
//! command layer stays a thin wrapper that reads a row from SQLite, calls one
//! of these functions, and translates `Err` into a user-facing string.
//!
//! Rules (see `docs/AGENTS-SALES-INSTRUCTIONS.md` §Autonomy limits):
//! * Any `dnc = true` lead → **CallBlocked::Dnc** unconditionally.
//! * Any `opted_out_at.is_some()` lead → **CallBlocked::OptedOut** unconditionally.
//! * Live sessions additionally require `consent_recording_at.is_some()`.
//! * Demo sessions do NOT require consent (they never contact a provider).

#![deny(warnings)]
#![forbid(unsafe_code)]

/// Session type discriminates between live (cloud provider) and demo
/// (offline synthetic) calls. Consent is enforced only for live sessions.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SessionKind {
    Demo,
    Live,
}

/// Lead compliance snapshot pulled from `leads` schema v6+.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LeadCompliance {
    pub id: String,
    pub dnc: bool,
    /// ISO 8601 timestamp of the moment consent was recorded, if any.
    pub consent_recording_at: Option<String>,
    /// ISO 8601 timestamp of an opt-out event, if any.
    pub opted_out_at: Option<String>,
}

/// Structured reason a call cannot proceed. Kept opaque enough to render
/// verbatim in the WarRoom banner without exposing internals.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CallBlocked {
    Dnc { lead_id: String },
    OptedOut { lead_id: String, at: String },
    ConsentMissing { lead_id: String },
}

impl std::fmt::Display for CallBlocked {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            CallBlocked::Dnc { lead_id } => {
                write!(f, "Lead {lead_id} is marked Do Not Call; live and demo sessions are blocked.")
            }
            CallBlocked::OptedOut { lead_id, at } => {
                write!(f, "Lead {lead_id} opted out at {at}; all sessions are blocked.")
            }
            CallBlocked::ConsentMissing { lead_id } => {
                write!(
                    f,
                    "Lead {lead_id} has no recorded recording consent; live provider call is blocked. Record consent or run in demo mode."
                )
            }
        }
    }
}

impl std::error::Error for CallBlocked {}

/// Central gate. Returns `Ok(())` iff the session is allowed to start.
///
/// # Errors
/// One of the `CallBlocked` variants when the lead fails a gate.
pub fn assert_callable(lead: &LeadCompliance, kind: SessionKind) -> Result<(), CallBlocked> {
    if lead.dnc {
        return Err(CallBlocked::Dnc {
            lead_id: lead.id.clone(),
        });
    }
    if let Some(at) = &lead.opted_out_at {
        return Err(CallBlocked::OptedOut {
            lead_id: lead.id.clone(),
            at: at.clone(),
        });
    }
    if matches!(kind, SessionKind::Live) && lead.consent_recording_at.is_none() {
        return Err(CallBlocked::ConsentMissing {
            lead_id: lead.id.clone(),
        });
    }
    Ok(())
}

/// Convenience — set DNC and clear consent atomically. Used by the
/// `set_lead_compliance` Tauri command. Return the updated snapshot so
/// the caller can persist it in one write.
#[must_use]
pub fn apply_dnc(mut lead: LeadCompliance, dnc: bool, at: &str) -> LeadCompliance {
    lead.dnc = dnc;
    if dnc {
        // Setting DNC should also record an opt-out timestamp so the audit
        // trail has a "when". Consent is not touched — if it was recorded,
        // we still want to preserve the historical fact.
        lead.opted_out_at = Some(at.to_string());
    }
    lead
}

/// Record consent explicitly. `apply_dnc` above intentionally does not
/// modify consent — this is the only entry point that does.
#[must_use]
pub fn apply_consent(mut lead: LeadCompliance, consented: bool, at: &str) -> LeadCompliance {
    lead.consent_recording_at = if consented { Some(at.to_string()) } else { None };
    lead
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base() -> LeadCompliance {
        LeadCompliance {
            id: "L1".to_string(),
            dnc: false,
            consent_recording_at: None,
            opted_out_at: None,
        }
    }

    #[test]
    fn demo_call_ok_without_consent() {
        assert!(assert_callable(&base(), SessionKind::Demo).is_ok());
    }

    #[test]
    fn live_call_blocked_without_consent() {
        let err = assert_callable(&base(), SessionKind::Live).unwrap_err();
        assert!(matches!(err, CallBlocked::ConsentMissing { .. }));
    }

    #[test]
    fn live_call_ok_with_consent() {
        let lead = apply_consent(base(), true, "2026-09-20T12:00:00Z");
        assert!(assert_callable(&lead, SessionKind::Live).is_ok());
    }

    #[test]
    fn dnc_blocks_demo_and_live() {
        let lead = apply_dnc(base(), true, "2026-09-20T12:00:00Z");
        assert!(matches!(
            assert_callable(&lead, SessionKind::Demo).unwrap_err(),
            CallBlocked::Dnc { .. }
        ));
        assert!(matches!(
            assert_callable(&lead, SessionKind::Live).unwrap_err(),
            CallBlocked::Dnc { .. }
        ));
    }

    #[test]
    fn opt_out_blocks_even_with_consent() {
        let mut lead = apply_consent(base(), true, "2026-09-20T12:00:00Z");
        lead.opted_out_at = Some("2026-09-20T13:00:00Z".into());
        assert!(matches!(
            assert_callable(&lead, SessionKind::Live).unwrap_err(),
            CallBlocked::OptedOut { .. }
        ));
    }

    #[test]
    fn apply_dnc_records_opt_out_timestamp() {
        let lead = apply_dnc(base(), true, "2026-09-20T12:00:00Z");
        assert_eq!(lead.opted_out_at.as_deref(), Some("2026-09-20T12:00:00Z"));
    }

    #[test]
    fn apply_dnc_false_does_not_reset_prior_optout() {
        // Regression: clearing DNC in the UI must not silently unblock a
        // lead that opted out. We keep opted_out_at until the user runs a
        // GDPR-erase.
        let mut lead = apply_dnc(base(), true, "2026-09-20T12:00:00Z");
        lead = apply_dnc(lead, false, "2026-09-21T12:00:00Z");
        assert!(!lead.dnc);
        assert!(lead.opted_out_at.is_some());
        assert!(matches!(
            assert_callable(&lead, SessionKind::Demo).unwrap_err(),
            CallBlocked::OptedOut { .. }
        ));
    }

    #[test]
    fn error_display_carries_lead_id() {
        let e = CallBlocked::Dnc {
            lead_id: "L42".to_string(),
        };
        assert!(e.to_string().contains("L42"));
        assert!(e.to_string().contains("Do Not Call"));
    }
}
