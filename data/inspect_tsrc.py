import sqlite3, sys
sys.stdout.reconfigure(encoding='utf-8')
db = r'C:\Users\chen\.codex\state_5.sqlite'
con = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
cur = con.cursor()
cur.execute("SELECT id, source, thread_source, title, recency_at_ms FROM threads WHERE source IN ('vscode','appServer','cli') ORDER BY recency_at_ms DESC LIMIT 8")
for r in cur.fetchall():
    print(r[0][:20], '| src=', r[1], '| tsrc=', r[2], '| rec=', r[3], '|', str(r[4])[:50])
con.close()
