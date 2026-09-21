//! Tamper-evident append-only audit chain.
//!
//! Each row's `integrity_hash` is HMAC-SHA256(prev_hash || canonical_row_json),
//! keyed by the per-launch ephemeral secret.

use rusqlite::{Connection, Error as SqlError};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::sync::Arc;
use tauri::{AppHandle, Manager, State};

pub struct AuditState {
    pub key: Arc<Vec<u8>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuditPayload {
    pub actor: String,
    pub event: String,
    #[serde(default, alias = "targetId", alias = "target_id")]
    pub target_id: Option<String>,
    #[serde(default, alias = "before_json")]
    pub before: Option<Value>,
    #[serde(default, alias = "after_json")]
    pub after: Option<Value>,
    #[serde(default)]
    pub note: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditVerifyResult {
    pub ok: bool,
    pub broken_at: Option<i64>,
}

pub struct AuditWriter<'a> {
    conn: &'a Connection,
    launch_key: &'a [u8],
}

impl<'a> AuditWriter<'a> {
    pub fn new(conn: &'a Connection, launch_key: &'a [u8]) -> Self {
        Self { conn, launch_key }
    }

    /// Append one event. Never fails silently — if the DB write fails, the
    /// caller MUST abort the underlying action (fail-closed audit).
    pub fn append(&self, p: &AuditPayload) -> Result<(), AuditError> {
        let prev_hash = self.last_hash()?;
        let ts = iso_utc_now();

        // canonical row = deterministic JSON of the visible fields.
        let row_json = canonical_row(&ts, p);
        let integrity_hash = hmac_hex(self.launch_key, &prev_hash, row_json.as_bytes());

        self.conn.execute(
            "INSERT INTO audit_events (ts, actor, event, target_id, before_json, after_json, note, prev_hash, integrity_hash)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            rusqlite::params![
                ts,
                p.actor,
                p.event,
                p.target_id,
                p.before.as_ref().map(|v| v.to_string()),
                p.after.as_ref().map(|v| v.to_string()),
                p.note,
                prev_hash,
                integrity_hash,
            ],
        )?;
        Ok(())
    }

    /// Verify the whole chain. `Ok(None)` = intact. `Ok(Some(id))` = first
    /// row whose recomputed hash does NOT match.
    pub fn verify(&self) -> Result<Option<i64>, AuditError> {
        let mut stmt = self.conn.prepare(
            "SELECT id, ts, actor, event, target_id, before_json, after_json, note, prev_hash, integrity_hash
             FROM audit_events ORDER BY id ASC",
        )?;
        let mut rows = stmt.query([])?;
        let mut prev = hmac_hex(self.launch_key, "", b"opencloser.audit.genesis");
        let mut first = true;
        while let Some(row) = rows.next()? {
            let id: i64 = row.get(0)?;
            let ts: String = row.get(1)?;
            let actor: String = row.get(2)?;
            let event: String = row.get(3)?;
            let target_id: Option<String> = row.get(4)?;
            let before_json: Option<String> = row.get(5)?;
            let after_json: Option<String> = row.get(6)?;
            let note: Option<String> = row.get(7)?;
            let stored_prev: String = row.get(8)?;
            let stored_hash: String = row.get(9)?;

            if first {
                if stored_prev != prev {
                    return Ok(Some(id));
                }
                first = false;
            } else if stored_prev != prev {
                return Ok(Some(id));
            }

            let p = AuditPayload {
                actor,
                event,
                target_id,
                before: before_json.as_deref().and_then(|s| serde_json::from_str(s).ok()),
                after: after_json.as_deref().and_then(|s| serde_json::from_str(s).ok()),
                note,
            };
            let row_json = canonical_row(&ts, &p);
            let expected = hmac_hex(self.launch_key, &stored_prev, row_json.as_bytes());
            if expected != stored_hash {
                return Ok(Some(id));
            }
            prev = stored_hash;
        }
        Ok(None)
    }

    fn last_hash(&self) -> Result<String, AuditError> {
        let hash: Option<String> = self
            .conn
            .query_row(
                "SELECT integrity_hash FROM audit_events ORDER BY id DESC LIMIT 1",
                [],
                |r| r.get(0),
            )
            .ok();
        Ok(hash.unwrap_or_else(|| hmac_hex(self.launch_key, "", b"opencloser.audit.genesis")))
    }
}

pub fn log_event(app: &AppHandle, payload: &AuditPayload) -> Result<(), String> {
    let state = app
        .try_state::<AuditState>()
        .ok_or_else(|| "Audit state not initialized".to_string())?;
    let conn = crate::db::commands::open_db(app)?;
    let writer = AuditWriter::new(&conn, &state.key);
    writer.append(payload).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn audit_append(
    app: AppHandle,
    state: State<'_, AuditState>,
    payload: AuditPayload,
) -> Result<(), String> {
    let conn = crate::db::commands::open_db(&app)?;
    let writer = AuditWriter::new(&conn, &state.key);
    writer.append(&payload).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn audit_verify_chain(
    app: AppHandle,
    state: State<'_, AuditState>,
) -> Result<AuditVerifyResult, String> {
    let conn = crate::db::commands::open_db(&app)?;
    let writer = AuditWriter::new(&conn, &state.key);
    match writer.verify() {
        Ok(None) => Ok(AuditVerifyResult {
            ok: true,
            broken_at: None,
        }),
        Ok(Some(id)) => Ok(AuditVerifyResult {
            ok: false,
            broken_at: Some(id),
        }),
        Err(e) => Err(e.to_string()),
    }
}

fn canonical_row(ts: &str, p: &AuditPayload) -> String {
    let mut obj = serde_json::Map::new();
    obj.insert("ts".into(), Value::String(ts.to_string()));
    obj.insert("actor".into(), Value::String(p.actor.clone()));
    obj.insert("event".into(), Value::String(p.event.clone()));
    obj.insert(
        "target_id".into(),
        p.target_id
            .as_ref()
            .map(|s| Value::String(s.clone()))
            .unwrap_or(Value::Null),
    );
    obj.insert("before".into(), p.before.clone().unwrap_or(Value::Null));
    obj.insert("after".into(), p.after.clone().unwrap_or(Value::Null));
    obj.insert(
        "note".into(),
        p.note
            .as_ref()
            .map(|s| Value::String(s.clone()))
            .unwrap_or(Value::Null),
    );
    Value::Object(obj).to_string()
}

fn hmac_hex(key: &[u8], prev_hash: &str, body: &[u8]) -> String {
    use hmac::{Hmac, Mac};
    use sha2::Sha256;
    type HmacSha256 = Hmac<Sha256>;
    let mut mac = HmacSha256::new_from_slice(key).expect("HMAC key length always accepted");
    mac.update(prev_hash.as_bytes());
    mac.update(b"|");
    mac.update(body);
    let bytes = mac.finalize().into_bytes();
    hex_encode(&bytes)
}

fn hex_encode(bytes: &[u8]) -> String {
    let mut s = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        s.push_str(&format!("{b:02x}"));
    }
    s
}

fn iso_utc_now() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let t = time_from_epoch(secs);
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}Z",
        t.year, t.month, t.day, t.hour, t.minute, t.second
    )
}

#[derive(Debug)]
struct BrokenDown {
    year: i32,
    month: u32,
    day: u32,
    hour: u32,
    minute: u32,
    second: u32,
}

fn time_from_epoch(mut secs: u64) -> BrokenDown {
    let second = (secs % 60) as u32;
    secs /= 60;
    let minute = (secs % 60) as u32;
    secs /= 60;
    let hour = (secs % 24) as u32;
    let mut days = (secs / 24) as i64;
    let mut year: i32 = 1970;
    loop {
        let ly = is_leap(year);
        let year_days = if ly { 366 } else { 365 };
        if days < year_days {
            break;
        }
        days -= year_days;
        year += 1;
    }
    let month_lengths = [
        31u32,
        if is_leap(year) { 29 } else { 28 },
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31,
    ];
    let mut month = 1u32;
    for (i, ml) in month_lengths.iter().enumerate() {
        if (days as u32) < *ml {
            month = (i as u32) + 1;
            break;
        }
        days -= *ml as i64;
    }
    let day = (days as u32) + 1;
    BrokenDown {
        year,
        month,
        day,
        hour,
        minute,
        second,
    }
}

fn is_leap(y: i32) -> bool {
    (y % 4 == 0 && y % 100 != 0) || (y % 400 == 0)
}

#[derive(Debug)]
pub enum AuditError {
    Db(SqlError),
}

impl From<SqlError> for AuditError {
    fn from(e: SqlError) -> Self {
        AuditError::Db(e)
    }
}

impl std::fmt::Display for AuditError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            AuditError::Db(e) => write!(f, "audit_log DB error: {e}"),
        }
    }
}

impl std::error::Error for AuditError {}

#[cfg(test)]
mod tests {
    use super::*;

    fn create_test_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE audit_events (
                id             INTEGER PRIMARY KEY AUTOINCREMENT,
                ts             TEXT    NOT NULL,
                actor          TEXT    NOT NULL,
                event          TEXT    NOT NULL,
                target_id      TEXT,
                before_json    TEXT,
                after_json     TEXT,
                note           TEXT,
                prev_hash      TEXT    NOT NULL,
                integrity_hash TEXT    NOT NULL
            );",
        )
        .unwrap();
        conn
    }

    #[test]
    fn audit_append_and_verify_clean_chain() {
        let conn = create_test_db();
        let key = b"secret-test-key-1234";
        let writer = AuditWriter::new(&conn, key);

        let p1 = AuditPayload {
            actor: "user".into(),
            event: "lead.dnc_set".into(),
            target_id: Some("lead_1".into()),
            before: None,
            after: None,
            note: Some("Opted out".into()),
        };
        writer.append(&p1).unwrap();

        let p2 = AuditPayload {
            actor: "system".into(),
            event: "call.started".into(),
            target_id: Some("call_1".into()),
            before: None,
            after: None,
            note: None,
        };
        writer.append(&p2).unwrap();

        assert_eq!(writer.verify().unwrap(), None);
    }

    #[test]
    fn audit_verify_detects_tampered_payload() {
        let conn = create_test_db();
        let key = b"secret-test-key-1234";
        let writer = AuditWriter::new(&conn, key);

        let p1 = AuditPayload {
            actor: "user".into(),
            event: "lead.dnc_set".into(),
            target_id: Some("lead_1".into()),
            before: None,
            after: None,
            note: Some("Opted out".into()),
        };
        writer.append(&p1).unwrap();

        let p2 = AuditPayload {
            actor: "system".into(),
            event: "call.started".into(),
            target_id: Some("call_1".into()),
            before: None,
            after: None,
            note: None,
        };
        writer.append(&p2).unwrap();

        // Tamper row 1 event text
        conn.execute("UPDATE audit_events SET event = 'tampered' WHERE id = 1", []).unwrap();
        assert_eq!(writer.verify().unwrap(), Some(1));
    }
}
