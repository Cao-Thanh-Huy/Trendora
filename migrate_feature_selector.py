import os
import sys

# Add the project root to sys.path so we can import core_engine
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from core_engine.storage.sqlite_conn import get_sqlite_conn

db_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'pipeline_state.db')
conn = get_sqlite_conn(db_path)

try:
    print("Creating feature_selector_studies table...")
    conn.execute("""
        CREATE TABLE IF NOT EXISTS feature_selector_studies (
            id TEXT PRIMARY KEY,
            status TEXT,
            total_trials INTEGER,
            completed_trials INTEGER,
            failed_trials INTEGER,
            created_at TEXT,
            updated_at TEXT
        )
    """)
    
    print("Adding study_id column to feature_selector_jobs...")
    # Check if column already exists
    cursor = conn.cursor()
    cursor.execute("PRAGMA table_info(feature_selector_jobs)")
    columns = [info[1] for info in cursor.fetchall()]
    
    if "study_id" not in columns:
        conn.execute("ALTER TABLE feature_selector_jobs ADD COLUMN study_id TEXT")
        print("Column study_id added successfully.")
    else:
        print("Column study_id already exists.")
        
    conn.commit()
    print("Migration successful.")
except Exception as e:
    print(f"Error during migration: {e}")
    conn.rollback()
finally:
    conn.close()
