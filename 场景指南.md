# 场景适配器系统 - 快速参考指南

## 快速开始

### 1. 在应用中使用场景适配器

#### JavaScript 中使用
```javascript
// 导入工厂
const { getInitializedFactory } = require('./src/utils/adapters/scenarios/ScenarioFactory');

// 获取初始化的工厂实例
const factory = await getInitializedFactory();

// 获取指定场景
const scenario = factory.getScenario('text2image');

// 获取场景的表单Schema
const schema = scenario.getFormSchema();

// 验证用户输入
const input = { prompt: '一只猫', style: 'realistic' };
const validation = scenario.validateInput(input);

// 转换输入
if (validation.valid) {
  const transformed = scenario.transformInput(input);
  console.log('转换后的输入:', transformed);
}
```

#### REST API 调用
```bash
# 获取所有场景
GET /api/scenarios

# 获取指定场景的Schema
GET /api/scenarios/text2image/schema

# 验证输入
POST /api/scenarios/text2image/validate
Body: { "prompt": "一只猫", "style": "realistic" }

# 转换输入
POST /api/scenarios/text2image/transform
Body: { "prompt": "一只猫", "style": "realistic" }

# 完整处理
POST /api/scenarios/text2image/process
Body: { "input": { "prompt": "一只猫", "style": "realistic" } }
```

### 2. 添加新的场景适配器

#### 步骤 1: 创建新场景类
```javascript
// src/utils/adapters/scenarios/YourScenario.js
import ScenarioAdapter from './ScenarioAdapter.js';

class YourScenario extends ScenarioAdapter {
  constructor() {
    super();
    this.scenarioType = 'your_scenario';
    this.requiredInputFields = ['field1', 'field2'];
    this.outputFields = ['output1', 'output2'];
  }

  validateInput(input) {
    const errors = [];
    if (!input.field1) errors.push('field1 是必填的');
    return { valid: errors.length === 0, errors };
  }

  transformInput(input) {
    return {
      field1: input.field1,
      field2: input.field2,
      type: this.scenarioType
    };
  }

  transformOutput(response) {
    return {
      output1: response.data,
      output2: response.metadata
    };
  }

  getFormSchema() {
    return {
      title: '你的场景',
      fields: [
        {
          name: 'field1',
          label: '字段1',
          type: 'text',
          required: true
        }
      ]
    };
  }
}

export default YourScenario;
```

#### 步骤 2: 注册新场景
编辑 `ScenarioFactory.js` 的 `initializeScenarios` 方法：
```javascript
const scenarioList = [
  // ... 现有场景
  { name: 'your_scenario', file: './YourScenario.js' }
];
```

---

## 8个场景快速参考

### 1. Text2Text - 文生文
```javascript
const scenario = factory.getScenario('text2text');
const input = {
  text: '需要优化的文本',
  requirement: '优化'  // 或 '润色', '总结'
};
```

**API端点**: `POST /api/scenarios/text2text/process`

---

### 2. Text2Image - 文生图
```javascript
const scenario = factory.getScenario('text2image');
const input = {
  prompt: '一个美丽的日落',
  style: 'realistic',      // realistic, anime, oil_painting, etc.
  width: 768,
  height: 768
};
```

**支持的风格**: 
- realistic (现实主义)
- anime (动漫)
- oil_painting (油画)
- watercolor (水彩)
- digital_art (数字艺术)
- cinematic (电影)

---

### 3. Image2Image - 图生图
```javascript
const scenario = factory.getScenario('image2image');
const input = {
  prompt: '转换成油画风格',
  imageUrl: 'https://example.com/image.jpg',
  strength: 0.7,           // 0-1, 值越大修改越明显
  negativePrompt: '模糊'
};
```

---

### 4. Text2Video - 文生视频
```javascript
const scenario = factory.getScenario('text2video');
const input = {
  prompt: '一只猫在跑步',
  duration: 10,            // 1-60秒
  fps: 30,                 // 12, 24, 30, 60
  resolution: '1080p'      // 480p, 720p, 1080p, 2k
};
```

---

### 5. Image2Video - 图生视频
```javascript
const scenario = factory.getScenario('image2video');
const input = {
  imageUrl: 'https://example.com/image.jpg',
  prompt: '让这个图片动起来',
  duration: 8,             // 秒数
  motionStrength: 0.8      // 0-1, 运动强度
};
```

---

### 6. Text2Voice - 文生语音
```javascript
const scenario = factory.getScenario('text2voice');
const input = {
  text: '你好，这是一条测试文本',
  voice: 'jiajia',         // 中文: jiajia, jiaming, jiajing, jeevan
                           // 英文: andrew, amber
  speed: 1.0,              // 0.5-2.0倍速
  pitch: 1.0,              // 0.5-2.0音调
  volume: 1.0              // 0.1-2.0音量
};
```

---

### 7. Text2Music - 文生音乐
```javascript
const scenario = factory.getScenario('text2music');
const input = {
  prompt: '轻松的背景音乐',
  duration: 30,            // 5-300秒
  genre: 'ambient',        // ambient, classical, electronic, jazz, etc.
  mood: 'calm',            // calm, energetic, dramatic, romantic, etc.
  bpm: 80                  // 60-180
};
```

**支持的流派**: ambient, classical, electronic, jazz, orchestral, folk

**支持的情绪**: calm, energetic, dramatic, romantic, mysterious, epic

---

### 8. Text2Sound - 文生音效
```javascript
const scenario = factory.getScenario('text2sound');
const input = {
  prompt: '下雨的声音，有打雷',
  duration: 15,            // 5-120秒
  intensity: 1.0,          // 0.1-2.0强度
  genre: 'nature'          // nature, urban, mechanical, impact, etc.
};
```

**支持的类型**: ambient, urban, nature, mechanical, impact, creature, magical, sci-fi

---

## 测试工具

### 1. 自动化测试脚本
```bash
node src/utils/adapters/scenarios/test-scenario-adapters.js
```

### 2. 可视化测试界面
在浏览器中打开: `http://localhost:3002/test-scenarios.html`

功能:
- ✅ 实时加载所有场景
- ✅ 动态生成表单
- ✅ Schema查看
- ✅ 输入验证
- ✅ 输入转换
- ✅ 完整处理
- ✅ 结果输出

---

## API 响应格式

### 成功响应
```json
{
  "success": true,
  "message": "操作成功",
  "scenarioType": "text2image",
  "data": {
    "imageUrl": "https://...",
    "width": 768,
    "height": 768
  }
}
```

### 失败响应
```json
{
  "success": false,
  "message": "输入验证失败",
  "errors": ["field1 是必填的", "field2 必须在 0-1 之间"]
}
```

---

## 常见问题

### Q: 如何自定义场景的表单字段?
A: 在 `getFormSchema()` 方法中定义 `fields` 数组，支持的字段类型:
- `text` - 文本输入
- `textarea` - 文本区域
- `select` - 下拉菜单
- `slider` - 滑块
- `number` - 数字输入

```javascript
getFormSchema() {
  return {
    fields: [
      { name: 'field1', label: '标签', type: 'text', required: true },
      { name: 'field2', label: '标签', type: 'select', options: [...] }
    ]
  };
}
```

### Q: 如何添加自定义的参数验证?
A: 在 `validateInput()` 方法中添加验证逻辑:

```javascript
validateInput(input) {
  const errors = [];
  
  // 必填字段验证
  if (!input.text) errors.push('文本是必填的');
  
  // 范围验证
  if (input.value < 0 || input.value > 100) {
    errors.push('值必须在 0-100 之间');
  }
  
  // 格式验证
  if (!input.email.includes('@')) {
    errors.push('无效的邮箱格式');
  }
  
  return { valid: errors.length === 0, errors };
}
```

### Q: 如何转换不同格式的API响应?
A: 在 `transformOutput()` 方法中处理不同的响应格式:

```javascript
transformOutput(response) {
  // 处理多种响应格式
  const url = response.imageUrl || response.data?.url || response.image;
  const metadata = response.metadata || {};
  
  return {
    imageUrl: url,
    width: metadata.width || response.width,
    height: metadata.height || response.height
  };
}
```

---

## 性能提示

1. **缓存Schema** - Schema在工厂初始化后缓存，避免重复加载
2. **延迟初始化** - 工厂支持异步初始化，不阻塞主线程
3. **错误恢复** - 单个场景加载失败不影响其他场景
4. **参数验证** - 在客户端验证输入，减少API调用

---

## 文件位置汇总

```
📁 src/utils/adapters/scenarios/
  ├── ScenarioAdapter.js (172 行) - 基础类
  ├── ScenarioFactory.js (165 行) - 工厂类
  ├── Text2TextScenario.js (87 行)
  ├── Text2ImageScenario.js (139 行)
  ├── Image2ImageScenario.js (133 行)
  ├── Text2VideoScenario.js (145 行)
  ├── Image2VideoScenario.js (140 行)
  ├── Text2VoiceScenario.js (167 行)
  ├── Text2MusicScenario.js (145 行)
  ├── Text2SoundScenario.js (217 行)
  └── test-scenario-adapters.js (508 行)

📁 src/routes/
  └── scenarios.js (379 行) - API路由

📁 public/
  └── test-scenarios.html (756 行) - 测试界面
```

---

**最后更新**: 2025-10-27
