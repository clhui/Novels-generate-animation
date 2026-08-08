import sqlite3, sys
for db in [r'C:\Users\chen\.codex\state_5.sqlite', r'C:\Users\chen\.codex\logs_2.sqlite']:
    print('====', db)
    try:
        con = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
        cur = con.cursor()
        cur.execute("SELECT name FROM sqlite_master WHERE type IN ('table','view')")
        tables = cur.fetchall()
        print('tables:', tables)
        for (t,) in tables:
            try:
                cur.execute(f'SELECT COUNT(*) FROM "{t}"')
                cnt = cur.fetchone()[0]
                print(f'  {t}: {cnt} rows')
            except Exception as e:
                print(f'  {t}: err {e}')
        con.close()
    except Exception as e:
        print('ERR', e)
