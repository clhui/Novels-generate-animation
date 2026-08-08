import sqlite3, sys
sys.stdout.reconfigure(encoding='utf-8')
db = r'C:\Users\chen\.codex\sqlite\codex-dev.db'
con = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
cur = con.cursor()
cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
for (t,) in cur.fetchall():
    try:
        cur.execute(f'SELECT COUNT(*) FROM "{t}"')
        print(t, cur.fetchone()[0])
    except Exception as e:
        print(t, 'ERR', e)
print('--- local_thread_catalog schema ---')
cur.execute('PRAGMA table_info(local_thread_catalog)')
for r in cur.fetchall():
    print(r[0], r[1])
con.close()
