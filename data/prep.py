# Read current bot and prepare rewrite
import io
p = r'D:\Projects\QoderProjects\小说生成动画片\scripts\lark-bot.mjs'
s = open(p, encoding='utf-8').read()
print('lines:', len(s.splitlines()))
print('has better-sqlite3:', 'better-sqlite3' in s)
