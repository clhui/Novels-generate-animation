import sqlite3, sys, time
sys.stdout.reconfigure(encoding='utf-8')
db = r'C:\Users\chen\.codex\state_5.sqlite'
con = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
cur = con.cursor()
cur.execute("SELECT id, source, title, created_at_ms, updated_at_ms FROM threads WHERE source='exec' ORDER BY created_at_ms DESC LIMIT 3")
for r in cur.fetchall():
    print(r[0], '|', r[1], '|', str(r[2])[:50], '|', r[3], '|', r[4])
con.close()
