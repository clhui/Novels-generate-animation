# API配置获取失败问题解决

## 问题描述
用户访问 `/api-config.html` 页面时，出现"获取API配置失败"的错误提示。

## 问题根源
API配置的路由接口在主 `server.js` 中没有被正确注册，导致前端JavaScript无法通过 `/api/configs` 接口获取API配置列表。

## 解决方案

### 已完成的修改

#### 1. 创建API配置路由文件
**文件**: `/src/routes/apiConfig.js`

创建了完整的RESTful API路由，支持以下操作：
- `GET /api/configs` - 获取所有API配置
- `GET /api/configs/:id` - 获取单个API配置
- `POST /api/configs` - 创建新配置
- `PUT /api/configs/:id` - 更新配置
- `DELETE /api/configs/:id` - 删除配置

#### 2. 更新主服务器文件
**文件**: `/server.js`

添加以下内容：
```javascript
// 导入API配置初始化和路由
const { initApiConfigTable } = require('./src/db/apiConfig');
const apiConfigRoutes = require('./src/routes/apiConfig');

// 初始化API配置表
initApiConfigTable();

// 注册API配置路由
app.use('/api/configs', apiConfigRoutes);
```

## 验证步骤

### 1. 测试API配置系统
运行诊断脚本：
```bash
node test-api-config.js
```

✅ 诊断结果：
- 成功获取6个已存在的配置
- 成功创建新配置
- 成功查询、更新和删除配置
- 所有数据库操作正常工作

### 2. 启动服务器并测试
```bash
npm start
```

然后访问：
```
http://localhost:3000/api-config.html
```

应该能看到：
- ✅ 页面正常加载
- ✅ 现有API配置列表显示
- ✅ 可以添加新配置
- ✅ 可以编辑、启用/禁用、删除配置
- ✅ API Key获取提示功能正常

## 文件变更总结

| 文件 | 状态 | 说明 |
|------|------|------|
| `/server.js` | ✅ 已修改 | 添加API配置路由和初始化调用 |
| `/src/routes/apiConfig.js` | ✅ 新建 | 完整的API配置RESTful路由 |
| `/src/db/apiConfig.js` | ✅ 已存在 | API配置数据库操作类（无需修改） |
| `/public/api-config.html` | ✅ 已存在 | API配置管理前端页面（无需修改） |

## 常见问题排查

### 问题1: 访问api-config.html后仍然报错"获取API配置失败"
**原因**: 服务器没有重启
**解决**: 
1. 停止当前服务器 (Ctrl+C)
2. 重新启动: `npm start` 或 `npm run dev`
3. 清除浏览器缓存或使用无痕浏览
4. 重新访问页面

### 问题2: 创建新配置时失败
**原因**: 可能是必填字段未填或格式不正确
**解决**:
- 确保填写了所有必填字段（配置名称、API类型、模型类型、端点、API Key）
- 对于Cloud端API，Secret Key是可选的
- 检查浏览器开发者工具（F12）中的错误信息

### 问题3: 数据库操作缓慢
**原因**: SQLite数据库表没有正确创建索引
**解决**: 
- 已在 `/src/db/sqlite.js` 中创建了必要的索引
- 如果问题仍存在，可以删除 `/data/novels.db` 文件让系统重新初始化

## 功能特性

### API配置管理系统已支持：
1. **多类型API支持**
   - 文生图 (Text to Image)
   - 文生视频 (Text to Video)
   - 图生视频 (Image to Video)
   - AI润色 (Polish)

2. **智能填充**
   - 选择模型类型时自动填充推荐端点
   - 减少用户手动输入

3. **API Key获取帮助**
   - 为每个API提供商提供详细的密钥获取步骤
   - 包含官方链接和成本说明

4. **配置管理**
   - 增删改查所有操作
   - 启用/禁用切换
   - 按类型筛选查看

5. **安全性**
   - API Key和Secret Key使用密码字段隐藏
   - 配置列表中只显示密钥的末尾4位
   - 所有敏感信息都被安全隐藏

## 相关文件清单

```
d:\Projects\QoderProjects\小说生成动画片\
├── server.js ✅ (已修改)
├── src/
│   ├── db/
│   │   ├── apiConfig.js (API配置DAO类)
│   │   └── sqlite.js (SQLite数据库连接)
│   ├── routes/
│   │   └── apiConfig.js ✅ (新建 - API路由)
│   └── ...其他文件
├── public/
│   └── api-config.html (API配置管理界面)
├── init-test-data.js (初始化测试数据脚本)
├── add-more-configs.js (添加更多测试数据脚本)
├── test-api-config.js ✅ (新建 - API配置测试脚本)
└── ...其他文件
```

## 下一步建议

1. **集成到主要工作流**
   - 在作品详情页添加"API配置管理"入口
   - 在工作流选择页面自动加载API配置

2. **扩展功能**
   - 添加API连接测试功能
   - 实现API配置导入/导出
   - 支持配置模板库

3. **监控和日志**
   - 记录API调用日志
   - 监控API可用性
   - 实现自动故障转移

## 支持

如有问题，请检查：
1. 服务器日志中是否有错误
2. 浏览器开发者工具（F12）中的网络选项卡
3. 数据库文件 `/data/novels.db` 是否存在
4. 运行 `node test-api-config.js` 进行系统诊断
