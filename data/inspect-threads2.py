import sqlite3, json, sys
sys.stdout.reconfigure(encoding='utf-8')
db = r'C:\Users\chen\.codex\state_5.sqlite'
con = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
cur = con.cursor()
cur.execute('SELECT id, source, title, updated_at_ms, recency_at_ms, archived, has_user_event, cwd FROM threads ORDER BY COALESCE(recency_at_ms, updated_at_ms*1000) DESC')
rows = cur.fetchall()
for r in rows:
    rid, source, title, upd, rec, arch, hue, cwd = r
    print(f'{rid} | src={source} | upd={upd} | rec={rec} | arch={arch} | userEvt={hue}')
    print(f'   title={str(title)[:80]!r}')
    print(f'   cwd={str(cwd)[:80]!r}')
con.close()
