import sqlite3, sys
sys.stdout.reconfigure(encoding='utf-8')
db = r'C:\Users\chen\.codex\state_5.sqlite'
con = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
cur = con.cursor()
cur.execute("SELECT id, source, title, created_at_ms, updated_at_ms, recency_at_ms FROM threads WHERE id='019fdf2d-d70d-7232-83c0-14ba4c7b90d3'")
print('dedicated:', cur.fetchone())
cur.execute("SELECT id, source, title, created_at_ms FROM threads WHERE source='exec' ORDER BY created_at_ms DESC LIMIT 3")
print('recent exec:', cur.fetchall())
con.close()
