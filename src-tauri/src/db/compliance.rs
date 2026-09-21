//! Call-compliance gates: DNC / opt-out / consent.
//!
//! Re-exports and wraps `compliance_core` to preserve compatibility with existing
//! commands and unit tests.

pub use compliance_core::{
    apply_consent, apply_dnc, assert_callable as assert_core_callable, CallBlocked, LeadCompliance,
    SessionKind,
};

pub fn assert_callable(dnc: i32, opted_out_at: Option<&str>) -> Result<(), String> {
    let lead = LeadCompliance {
        id: "lead".into(),
        dnc: dnc != 0,
        consent_recording_at: None,
        opted_out_at: opted_out_at
            .filter(|value| !value.trim().is_empty())
            .map(|v| v.to_string()),
    };
    compliance_core::assert_callable(&lead, SessionKind::Demo).map_err(|e| e.to_string())
}

pub fn assert_live_callable(
    dnc: i32,
    opted_out_at: Option<&str>,
    consent_at: Option<&str>,
) -> Result<(), String> {
    let lead = LeadCompliance {
        id: "lead".into(),
        dnc: dnc != 0,
        consent_recording_at: consent_at
            .filter(|value| !value.trim().is_empty())
            .map(|v| v.to_string()),
        opted_out_at: opted_out_at
            .filter(|value| !value.trim().is_empty())
            .map(|v| v.to_string()),
    };
    compliance_core::assert_callable(&lead, SessionKind::Live).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn demo_call_allowed_without_consent() {
        assert!(assert_callable(0, None).is_ok());
        assert!(assert_callable(0, Some("")).is_ok());
    }

    #[test]
    fn dnc_blocks_demo_and_live() {
        let err = assert_callable(1, None).unwrap_err();
        assert!(err.contains("Do Not Call"));
        assert!(assert_live_callable(1, None, Some("2026-01-01T00:00:00Z")).is_err());
    }

    #[test]
    fn opt_out_timestamp_blocks() {
        let err = assert_callable(0, Some("2026-01-01T00:00:00Z")).unwrap_err();
        assert!(err.contains("opted out"));
    }

    #[test]
    fn live_call_requires_consent() {
        let err = assert_live_callable(0, None, None).unwrap_err();
        assert!(err.contains("consent"));
        assert!(assert_live_callable(0, None, Some("2026-01-01T00:00:00Z")).is_ok());
    }
}
