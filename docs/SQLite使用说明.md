# SQLite 轻量级数据库使用说明

## 📦 数据库特性

项目现已集成 **SQLite** 轻量级数据库，具有以下优势：

✅ **零配置** - 无需安装独立数据库服务  
✅ **文件存储** - 所有数据保存在单个 `.db` 文件中  
✅ **高性能** - 适合中小型应用，读写速度快  
✅ **跨平台** - Windows/Mac/Linux 完全兼容  
✅ **持久化** - 数据永久保存，重启服务器不丢失  

---

## 🗂️ 数据库位置

数据库文件位置：`data/novels.db`

所有数据都保存在这个文件中，包括：
- 小说内容
- 素材信息
- 剧集数据
- 分镜信息
- 中间产物

---

## 📊 数据表结构

### 1️⃣ **novels** - 小说表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | 主键 |
| title | TEXT | 标题 |
| content | TEXT | 内容 |
| author | TEXT | 作者 |
| genre | TEXT | 类型 |
| status | TEXT | 状态 (draft/published) |
| version | INTEGER | 版本号 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

### 2️⃣ **assets** - 素材表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | 主键 |
| novel_id | TEXT | 关联小说ID |
| type | TEXT | 素材类型 |
| category | TEXT | 分类 |
| name | TEXT | 名称 |
| description | TEXT | 描述 |
| prompt | TEXT | 提示词 |
| file_path | TEXT | 文件路径 |
| metadata | TEXT | 元数据(JSON) |

### 3️⃣ **episodes** - 剧集表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | 主键 |
| novel_id | TEXT | 关联小说ID |
| episode_number | INTEGER | 集数 |
| title | TEXT | 标题 |
| content | TEXT | 内容 |
| summary | TEXT | 摘要 |
| duration | INTEGER | 时长(秒) |
| status | TEXT | 状态 |

### 4️⃣ **scenes** - 分镜表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | 主键 |
| episode_id | TEXT | 关联剧集ID |
| scene_number | INTEGER | 场景号 |
| description | TEXT | 描述 |
| prompt | TEXT | 提示词 |
| first_frame_prompt | TEXT | 首帧提示词 |
| duration | INTEGER | 时长 |
| assets | TEXT | 关联素材(JSON) |
| video_path | TEXT | 视频路径 |
| status | TEXT | 状态 |

### 5️⃣ **intermediate_products** - 中间产物表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | 主键 |
| source_id | TEXT | 源ID |
| source_type | TEXT | 源类型 |
| product_type | TEXT | 产物类型 |
| data | TEXT | 数据(JSON) |
| metadata | TEXT | 元数据(JSON) |

---

## 🚀 启动服务器

```bash
# 使用 SQLite 数据库启动（推荐）
npm start

# 或直接运行
node server-simple.js
```

服务器启动后会自动：
1. 创建 `data` 目录
2. 初始化 `novels.db` 数据库文件
3. 创建所有必要的数据表和索引

---

## 🔧 API 使用示例

### 创建小说
```powershell
$body = @{
    title='三国演义'
    content='话说天下大势，分久必合，合久必分。'
    author='罗贯中'
    genre='历史小说'
} | ConvertTo-Json -Compress

Invoke-WebRequest -Uri http://localhost:3002/api/novels `
    -Method POST `
    -ContentType 'application/json; charset=utf-8' `
    -Body $body
```

### 获取所有小说
```powershell
Invoke-WebRequest -Uri http://localhost:3002/api/novels -Method GET
```

### 获取单个小说
```powershell
Invoke-WebRequest -Uri http://localhost:3002/api/novels/{id} -Method GET
```

### 更新小说
```powershell
$body = @{
    title='三国演义（修订版）'
    content='更新后的内容'
} | ConvertTo-Json -Compress

Invoke-WebRequest -Uri http://localhost:3002/api/novels/{id} `
    -Method PUT `
    -ContentType 'application/json; charset=utf-8' `
    -Body $body
```

### 删除小说
```powershell
Invoke-WebRequest -Uri http://localhost:3002/api/novels/{id} -Method DELETE
```

---

## 💡 数据库管理工具

推荐使用以下工具查看和管理 SQLite 数据库：

1. **DB Browser for SQLite** (免费)
   - 下载地址: https://sqlitebrowser.org/
   - 可视化界面，支持查看表结构、执行SQL等

2. **VS Code 插件**
   - SQLite Viewer
   - SQLite Explorer

3. **命令行工具**
   ```bash
   sqlite3 data/novels.db
   ```

---

## 📝 数据备份

由于所有数据都在一个文件中，备份非常简单：

```bash
# 复制数据库文件即可
copy data\novels.db data\novels.backup.db
```

---

## ⚠️ 注意事项

1. **并发写入**: SQLite 在高并发写入场景下性能有限，适合中小型应用
2. **文件权限**: 确保应用有权限读写 `data` 目录
3. **定期备份**: 建议定期备份数据库文件
4. **升级MongoDB**: 如需更高性能，可随时切换到 MongoDB（使用 `npm run start:mongo`）

---

## 🎯 优势对比

| 特性 | SQLite | MongoDB |
|------|--------|---------|
| 安装配置 | ✅ 零配置 | ❌ 需要安装服务 |
| 数据持久化 | ✅ 文件存储 | ✅ 专业存储 |
| 性能 | ⭐⭐⭐ 中等 | ⭐⭐⭐⭐⭐ 高 |
| 并发处理 | ⭐⭐ 有限 | ⭐⭐⭐⭐⭐ 优秀 |
| 适用场景 | 中小型应用 | 大型应用 |
| 学习成本 | ⭐ 低 | ⭐⭐⭐ 中等 |

---

**当前项目推荐**: 使用 SQLite 即可满足需求，简单高效！🎉
