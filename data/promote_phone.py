import sqlite3, sys, time
sys.stdout.reconfigure(encoding='utf-8')
db = r'C:\Users\chen\.codex\state_5.sqlite'
tid = '019fdf2d-d70d-7232-83c0-14ba4c7b90d3'
now_ms = int(time.time()*1000)
now_s = int(time.time())
title = '📱 手机聊天'
con = sqlite3.connect(db, timeout=15)
cur = con.cursor()
cur.execute("UPDATE threads SET source='vscode', title=?, preview=?, updated_at=?, updated_at_ms=?, recency_at=?, recency_at_ms=? WHERE id=?",
            (title, title, now_s, now_ms, now_s, now_ms, tid))
print('updated', cur.rowcount)
con.commit()
cur.execute("SELECT id, source, title, updated_at_ms, recency_at_ms FROM threads WHERE id=?", (tid,))
print(cur.fetchone())
con.close()
