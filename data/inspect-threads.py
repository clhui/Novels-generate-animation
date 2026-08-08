import sqlite3, json
db = r'C:\Users\chen\.codex\state_5.sqlite'
con = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
cur = con.cursor()
cur.execute('PRAGMA table_info(threads)')
print('=== columns ===')
for row in cur.fetchall():
    print(row)
cur.execute('SELECT * FROM threads')
rows = cur.fetchall()
print('=== rows ===')
cols = [d[0] for d in cur.description]
for r in rows:
    print(json.dumps(dict(zip(cols, r)), ensure_ascii=False, default=str)[:600])
con.close()
