import sqlite3, sys, time
sys.stdout.reconfigure(encoding='utf-8')
db = r'C:\Users\chen\.codex\state_5.sqlite'
now_ms = int(time.time() * 1000)
now_s = int(time.time())
updates = [
    ('019fdd63-e739-7412-af08-577c8033fa63', '📱 手机：整个屏幕'),
    ('019fdd62-cbe2-7761-a322-09ac50642605', '📱 手机：电脑截个图发给我'),
    ('019fdd61-1684-7ee2-a765-fd3171b6049d', '📱 手机：今天天气怎么样？'),
    ('019fdd5a-a8a5-7823-b319-4cb503b696d5', '📱 手机：自动回复测试'),
]
con = sqlite3.connect(db, timeout=15)
cur = con.cursor()
for tid, title in updates:
    cur.execute(
        "UPDATE threads SET source='vscode', title=?, preview=?, first_user_message=?, updated_at=?, updated_at_ms=?, recency_at=?, recency_at_ms=? WHERE id=?",
        (title, title, title, now_s, now_ms, now_s, now_ms, tid))
    print('updated', tid, 'rows=', cur.rowcount)
con.commit()
con.close()
print('done')
