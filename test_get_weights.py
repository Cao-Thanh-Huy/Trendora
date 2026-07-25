from core_engine.storage.duckdb_conn import get_duckdb_conn

def get_class_weights():
    try:
        duck_conn = get_duckdb_conn()
        query = """
            SELECT l.direction, count(*) as c
            FROM features_m1 f
            JOIN labels_m1 l ON f.ts = l.ts
            JOIN raw_ohlcv_m1 r ON f.ts = r.ts
            GROUP BY l.direction
        """
        df = duck_conn.execute(query).df()
        counts = df.set_index('direction')['c'].to_dict()
        print("Counts:", counts)
        
        count_0 = counts.get('down', 1)
        count_1 = counts.get('up', 1)
        count_2 = counts.get('flat', 1)
        
        scale_pos_weight = count_0 / max(1, count_1)
        
        total = count_0 + count_1 + count_2
        class_weight = {
            0: total / (3.0 * max(1, count_0)),
            1: total / (3.0 * max(1, count_1)),
            2: total / (3.0 * max(1, count_2))
        }
        
        return scale_pos_weight, class_weight
    except Exception as e:
        print("Error:", e)
        return 1.0, None

if __name__ == "__main__":
    print(get_class_weights())
