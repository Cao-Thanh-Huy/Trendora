import sqlite3
import os

def get_sqlite_conn(path, read_only=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if read_only and os.path.exists(path):
        uri_path = os.path.abspath(path).replace('\\', '/')
        conn = sqlite3.connect(f"file:{uri_path}?mode=ro", uri=True)
    else:
        conn = sqlite3.connect(path)
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA busy_timeout=5000;")
    return conn
