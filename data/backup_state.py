import sqlite3, shutil, os, datetime
src = r'C:\Users\chen\.codex\state_5.sqlite'
bdir = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'backups')
os.makedirs(bdir, exist_ok=True)
stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
dst = os.path.join(bdir, f'state_5-{stamp}.sqlite')
con = sqlite3.connect(f'file:{src}?mode=ro', uri=True)
try:
    b = sqlite3.connect(dst)
    try:
        con.backup(b)
        print('backup-ok', dst)
    finally:
        b.close()
finally:
    con.close()
for ext in ['-wal', '-shm']:
    f = src + ext
    if os.path.exists(f):
        d = dst + ext
        shutil.copy2(f, d)
        print('copied', d, os.path.getsize(d))
print('size', os.path.getsize(dst))
