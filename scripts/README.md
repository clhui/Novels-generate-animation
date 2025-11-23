# 🔧 脚本和工具集

本目录包含各种用于开发、测试和初始化的脚本。

## 📂 目录结构

```
scripts/
├── tests/       - 测试脚本 (API验证、功能测试等)
├── debug/       - 调试脚本 (问题诊断和调试)
├── setup/       - 初始化脚本 (数据初始化、配置添加)
└── README.md    - 本文件
```

## 🧪 测试脚本 (tests/)

### API验证相关

- **test-aliyun-api.js** - 阿里云API测试
  ```bash
  node scripts/tests/test-aliyun-api.js
  ```
  测试阿里云的文生文、文生图等API

- **test-api-config.js** - API配置测试
  ```bash
  node scripts/tests/test-api-config.js
  ```
  测试API配置的创建、读取、更新、删除操作

- **test-api-validation.js** - API验证功能测试
  ```bash
  node scripts/tests/test-api-validation.js
  ```
  测试API配置的验证功能

- **test-api-validation-debug.js** - API验证调试版本
  ```bash
  node scripts/tests/test-api-validation-debug.js
  ```
  带详细日志的API验证测试

### 功能测试

- **test-polish-api.js** - 文本润色API测试
  ```bash
  node scripts/tests/test-polish-api.js
  ```
  测试AI润色功能

- **test-polish.js** - 润色功能完整测试
  ```bash
  node scripts/tests/test-polish.js
  ```
  测试小说内容的润色处理

- **test-workflow.js** - 工作流测试
  ```bash
  node scripts/tests/test-workflow.js
  ```
  测试基础工作流功能

- **test-workflow-selector.js** - 工作流选择页面测试
  ```bash
  node scripts/tests/test-workflow-selector.js
  ```
  测试工作流选择系统

## 🐛 调试脚本 (debug/)

- **debug-api-validation.js** - API验证调试工具
  ```bash
  node scripts/debug/debug-api-validation.js
  ```
  用于诊断和调试API验证问题,包含详细的日志输出

## 🚀 初始化脚本 (setup/)

- **init-test-data.js** - 初始化测试数据
  ```bash
  node scripts/setup/init-test-data.js
  ```
  创建示例小说、剧集、场景等测试数据

- **add-more-configs.js** - 添加更多API配置
  ```bash
  node scripts/setup/add-more-configs.js
  ```
  向数据库添加预设的API配置示例(阿里云、OpenAI等)

## 📖 使用指南

### 运行测试

```bash
# 确保服务器正在运行
node server-simple.js &

# 然后在另一个终端运行测试
node scripts/tests/test-api-validation.js
```

### 初始化数据

```bash
# 创建测试数据
node scripts/setup/init-test-data.js

# 添加API配置
node scripts/setup/add-more-configs.js
```

### 调试问题

```bash
# 调试API验证
node scripts/debug/debug-api-validation.js

# 查看详细输出
node scripts/tests/test-api-validation-debug.js
```

## ⚠️ 注意事项

1. **依赖关系**: 这些脚本都依赖于运行中的服务器实例
2. **端口配置**: 确保 `server-simple.js` 运行在预期的端口(默认3002)
3. **API密钥**: 某些测试需要有效的API密钥(可通过 `add-more-configs.js` 添加)
4. **数据库**: 确保SQLite数据库在 `/data/novels.db` 可用

## 🔧 常见操作

### 设置开发环境

```bash
# 1. 启动服务器
npm start

# 2. 初始化数据
node scripts/setup/init-test-data.js

# 3. 添加API配置
node scripts/setup/add-more-configs.js

# 4. 运行测试验证
node scripts/tests/test-api-validation.js
```

### 快速测试

```bash
# 一键测试所有API配置
node scripts/tests/test-api-config.js

# 调试特定问题
node scripts/debug/debug-api-validation.js
```

### 重置数据

```bash
# 删除现有数据库
rm data/novels.db

# 重新初始化
node scripts/setup/init-test-data.js
```

## 📋 脚本列表速查

| 脚本 | 用途 | 运行 |
|------|------|------|
| test-api-config.js | API配置CRUD | `node scripts/tests/test-api-config.js` |
| test-api-validation.js | API验证测试 | `node scripts/tests/test-api-validation.js` |
| test-aliyun-api.js | 阿里云API | `node scripts/tests/test-aliyun-api.js` |
| test-polish.js | 文本润色 | `node scripts/tests/test-polish.js` |
| test-workflow.js | 工作流测试 | `node scripts/tests/test-workflow.js` |
| debug-api-validation.js | API验证调试 | `node scripts/debug/debug-api-validation.js` |
| init-test-data.js | 初始化数据 | `node scripts/setup/init-test-data.js` |
| add-more-configs.js | 添加配置 | `node scripts/setup/add-more-configs.js` |

## 💡 最佳实践

1. **在运行脚本前,始终启动服务器**
2. **使用调试脚本诊断问题,而不是直接修改代码**
3. **定期运行测试确保系统功能正常**
4. **在提交代码前,运行完整的测试套件**

## 🆘 故障排除

### 脚本连接失败
- 检查 `server-simple.js` 是否正在运行
- 验证端口配置(默认3002)
- 检查网络连接

### API密钥错误
- 运行 `node scripts/setup/add-more-configs.js` 添加有效配置
- 检查 `src/db/apiConfig.js` 中的配置格式

### 数据库问题
- 删除 `/data/novels.db` 重新初始化
- 运行 `node scripts/setup/init-test-data.js`

---

**最后更新**: 2025-10-26
