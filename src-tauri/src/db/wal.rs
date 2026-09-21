//! SQLite WAL mode and safety pragmas.
//!
//! Enables WAL journal mode, NORMAL synchronous, foreign keys, and busy timeout
//! on SQLite connections. Safe and idempotent on every launch.

use rusqlite::{Connection, Error as SqlError};

/// Apply the recommended SQLite pragmas.
///
/// * `busy_timeout=5000` — 5s wait on concurrent lock
/// * `journal_mode=WAL` — write-ahead logging
/// * `synchronous=NORMAL` — durability without fsync per transaction
/// * `foreign_keys=ON` — cascade delete enforcement
pub fn apply(conn: &Connection) -> Result<String, SqlError> {
    conn.pragma_update(None, "busy_timeout", 5_000)?;
    let mode: String = conn.pragma_update_and_check(None, "journal_mode", "WAL", |r| r.get(0))?;
    conn.pragma_update(None, "synchronous", "NORMAL")?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    Ok(mode)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wal_and_normal_are_applied() {
        let conn = Connection::open_in_memory().unwrap();
        let mode = apply(&conn).unwrap();
        assert!(mode.eq_ignore_ascii_case("wal") || mode.eq_ignore_ascii_case("memory"));
        let sync: i32 = conn
            .pragma_query_value(None, "synchronous", |r| r.get(0))
            .unwrap();
        assert_eq!(sync, 1);
        let fk: i32 = conn
            .pragma_query_value(None, "foreign_keys", |r| r.get(0))
            .unwrap();
        assert_eq!(fk, 1);
    }
}
