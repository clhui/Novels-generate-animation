import sqlite3, sys
sys.stdout.reconfigure(encoding='utf-8')
db = r'C:\Users\chen\.codex\sqlite\codex-dev.db'
con = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
cur = con.cursor()
for t in ['local_thread_catalog_sync_state','local_thread_catalog_hosts','local_thread_catalog_metadata']:
    print('===', t)
    cur.execute(f'SELECT * FROM "{t}"')
    cols = [d[0] for d in cur.description]
    print(cols)
    for row in cur.fetchall():
        print(row)
con.close()
