import sqlite3

DB_NAME = "dispenser.db"

def get_conn():
    conn = sqlite3.connect(DB_NAME, timeout=5, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    print("[DB] Database successfully connected")
    return conn
    
def init_db():
    conn = get_conn()
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("""
        CREATE TABLE IF NOT EXISTS dispenser (
            id TEXT PRIMARY KEY,
            gedung TEXT NOT NULL,
            lantai TEXT NOT NULL,
            lokasi TEXT,
            aktif INTEGER DEFAULT 1
        );
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS history_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            dispenser_id TEXT,
            event_type TEXT,  -- Contoh: 'EMPTY', 'REFILLED', 'OFFLINE'
            weight_at_event REAL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(dispenser_id) REFERENCES dispenser(id)
        );
    """)
    conn.commit()
    conn.close()
    print("[DB] Database successfully created")

