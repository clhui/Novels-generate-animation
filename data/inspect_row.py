import sqlite3, sys
sys.stdout.reconfigure(encoding='utf-8')
db = r'C:\Users\chen\.codex\state_5.sqlite'
con = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
cur = con.cursor()
cur.execute("SELECT * FROM threads WHERE id IN ('019fdd63-e739-7412-af08-577c8033fa63','019fdd62-cbe2-7761-a322-09ac50642605','019fdd61-1684-7ee2-a765-fd3171b6049d','019fdd5a-a8a5-7823-b319-4cb503b696d5')")
cols = [d[0] for d in cur.description]
for row in cur.fetchall():
    print('='*20)
    for c, v in zip(cols, row):
        s = str(v)
        print(f'{c}: {s[:400]}')
con.close()
