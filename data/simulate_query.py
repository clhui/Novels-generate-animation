import sqlite3, sys
sys.stdout.reconfigure(encoding='utf-8')
db = r'C:\Users\chen\.codex\state_5.sqlite'
con = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
cur = con.cursor()
# Simulate the app-server query seen in codex.exe:
# WHERE 1=1 AND archived=0 AND preview <> '' AND thread_section_id IS NULL
#   AND source IN (vscode) ... ORDER BY updated_at DESC LIMIT 100
for src_filter in [("['vscode']",), ("[] (no filter)",)]:
    pass
cur.execute('''
  SELECT id, source, title, updated_at_ms, preview
  FROM threads
  WHERE 1=1 AND archived=0 AND preview <> '' AND thread_section_id IS NULL
    AND source IN ('vscode')
  ORDER BY COALESCE(recency_at_ms, updated_at_ms) DESC
  LIMIT 12
''')
print('=== WITH source IN (vscode) ===')
for r in cur.fetchall():
    print(r[0][:20], '|', r[1], '|', str(r[2])[:30], '|', r[3])
cur.execute('''
  SELECT id, source, title, updated_at_ms
  FROM threads
  WHERE 1=1 AND archived=0 AND preview <> '' AND thread_section_id IS NULL
  ORDER BY COALESCE(recency_at_ms, updated_at_ms) DESC
  LIMIT 12
''')
print('=== NO source filter ===')
for r in cur.fetchall():
    print(r[0][:20], '|', r[1], '|', str(r[2])[:30], '|', r[3])
con.close()
