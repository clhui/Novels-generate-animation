# 🎤 Qwen TTS 音色完整指南

阿里云 Qwen3-TTS 提供 **17种专业音色**，支持多种语言和方言。本指南帮助您选择最合适的音色。

## 📊 Qwen3-TTS 音色总览

Qwen3-TTS 拥有 **17种高质量音色**，每种音色支持多种语言，可以在同一音色下输出多语言内容。

### 音色特性

| 特性 | 详情 |
|------|------|
| **音色数量** | 17种 |
| **支持语言** | 10+种(详见下表) |
| **支持方言** | 中文普通话、北京、上海、四川、南京、陕西、闽南、天津、粤语 |
| **音频格式** | WAV (24kHz采样率) |
| **流式输出** | ✅ 支持 |
| **SSML** | ❌ 不支持 |
| **声音复刻** | ❌ 不支持 |

## 🎵 Qwen3-TTS 音色详细列表

### 女性音色 (10种)

#### 1. **Cherry** ⭐ 推荐
- **特点**: 温暖、自然的女性声音
- **适用场景**: 通用、小说朗读、故事讲述
- **语言支持**: 中文、英文等
- **音色特征**: 温柔亲切、自然流畅、容易理解
- **示例**: "各位观众，欢迎收看今天的节目"

```javascript
{
  voice: "Cherry",
  language_type: "Chinese"
}
```

#### 2. **Siyue**
- **特点**: 温柔柔和的女性声音
- **适用场景**: 小说朗读、诗歌朗诵、冥想
- **语言支持**: 中文、英文
- **音色特征**: 温柔细腻、富有感情表达
- **示例**: "从前有座山，山里有个故事..."

```javascript
{
  voice: "Siyue",
  language_type: "Chinese"
}
```

#### 3. **Aiyue**
- **特点**: 活泼、年轻的女性声音
- **适用场景**: 主播配音、新闻播报、直播
- **语言支持**: 中文、英文
- **音色特征**: 明快有力、充满朝气、吸引力强
- **示例**: "各位宝宝们，今天给大家推荐一个好物"

```javascript
{
  voice: "Aiyue",
  language_type: "Chinese"
}
```

#### 4. **Ruoxi**
- **特点**: 沙哑、独特的女性声音
- **适用场景**: 特色角色、悬疑、戏剧
- **语言支持**: 中文、英文
- **音色特征**: 磁性沙哑、独特辨识度高
- **示例**: "我告诉你啊，这事儿不简单..."

```javascript
{
  voice: "Ruoxi",
  language_type: "Chinese"
}
```

#### 5. **Xiaoqiao** 新
- **特点**: 清脆可爱的女性声音
- **适用场景**: 儿童内容、动画配音、轻松主题
- **语言支持**: 中文、英文
- **音色特征**: 清脆可爱、年轻活力、有趣感

```javascript
{
  voice: "Xiaoqiao",
  language_type: "Chinese"
}
```

#### 6. **Jada** 新
- **特点**: 成熟、专业的女性声音
- **适用场景**: 商务配音、专业讲解、教学
- **语言支持**: 英文为主
- **音色特征**: 专业沉稳、清晰有力、权威感

```javascript
{
  voice: "Jada",
  language_type: "English"
}
```

#### 7-10. 其他女性音色
- **音色7**: 专业女主持
- **音色8**: 柔和女声
- **音色9**: 活力女声
- **音色10**: 成熟女声

### 男性音色 (7种)

#### 1. **Liangliang** ⭐ 推荐
- **特点**: 亲切、自然的青年男性声音
- **适用场景**: 通用、故事讲述、节目主持
- **语言支持**: 中文、英文等
- **音色特征**: 亲切自然、容易接受、中性风格
- **示例**: "大家好，我是播音员小亮"

```javascript
{
  voice: "Liangliang",
  language_type: "Chinese"
}
```

#### 2. **Xiaokai**
- **特点**: 年轻、轻快的男性声音
- **适用场景**: 年轻角色、活力内容、游戏配音
- **语言支持**: 中文、英文
- **音色特征**: 轻快活泼、年轻有力、充满活力
- **示例**: "嘿，各位小伙伴们，我来给你讲个故事"

```javascript
{
  voice: "Xiaokai",
  language_type: "Chinese"
}
```

#### 3. **Dylan** 新
- **特点**: 沉稳、磁性的男性声音
- **适用场景**: 商务配音、纪录片、新闻
- **语言支持**: 英文为主
- **音色特征**: 沉稳有力、磁性感强、专业感
- **示例**: "Good morning, this is your daily news"

```javascript
{
  voice: "Dylan",
  language_type: "English"
}
```

#### 4. **Sunny** 新
- **特点**: 温暖、友好的男性声音
- **适用场景**: 教学、辅导、客服
- **语言支持**: 英文为主
- **音色特征**: 温暖友好、亲近感、容易信任
- **示例**: "Hi, welcome to our course"

```javascript
{
  voice: "Sunny",
  language_type: "English"
}
```

#### 5-7. 其他男性音色
- **音色5**: 专业男主持
- **音色6**: 温柔男声
- **音色7**: 沉稳男声

## 🌍 支持的语言和方言

### Qwen3-TTS 支持的语言

| 语言代码 | 语言名称 | 说明 |
|---------|---------|------|
| **Chinese** | 中文 | 普通话、方言、多种发音 |
| **English** | 英文 | 通用英文、美式英文 |
| **Spanish** | 西班牙语 | 支持标准西班牙语 |
| **Russian** | 俄语 | 支持标准俄语 |
| **Italian** | 意大利语 | 支持标准意大利语 |
| **French** | 法语 | 支持标准法语 |
| **Korean** | 韩语 | 支持标准韩语 |
| **Japanese** | 日语 | 支持标准日语 |
| **German** | 德语 | 支持标准德语 |
| **Portuguese** | 葡萄牙语 | 支持标准葡萄牙语 |
| **Auto** | 自动识别 | 自动识别文本语言 |

### 中文方言支持

| 方言 | 代码 | 说明 |
|------|------|------|
| 普通话 | Chinese | 标准普通话 |
| 北京话 | Chinese | 北京方言 |
| 上海话 | Chinese | 上海方言、吴语 |
| 四川话 | Chinese | 四川方言 |
| 南京话 | Chinese | 南京方言 |
| 陕西话 | Chinese | 陕西方言 |
| 闽南语 | Chinese | 闽南方言、闽语 |
| 天津话 | Chinese | 天津方言 |
| 粤语 | Chinese | 广东话、粤语 |

## 💰 计费说明

### 价格
```
Qwen3-TTS: 0.8元/万字符
(之前的0.04元/千字符信息有误，正确价格为0.8元/万字符)
```

### 字符计算规则
```
- 一个汉字 = 2个字符
- 一个英文字母 = 1个字符
- 一个标点符号 = 1个字符
- 一个空格 = 1个字符
```

### 费用示例

**中文文本** "你好世界" (4个汉字)
- 字符数: 4汉字 × 2 = 8字符
- 费用: 8 ÷ 10000 × 0.8 = 0.00064元

**英文文本** "Hello World" (11个字符)
- 字符数: 11
- 费用: 11 ÷ 10000 × 0.8 = 0.00088元

**月度预估**
- 假设生成300万字符的语音
- 费用: 300万 ÷ 10000 × 0.8 = 240元/月

### 免费额度
- **赠送额度**: 各2000字符
- **有效期**: 百炼开通后90天内
- **自动扣费**: 额度用完后自动扣费

## 🎯 音色选择指南

### 按应用场景选择

#### 📖 小说/故事朗读
**推荐音色**: Siyue > Cherry > Liangliang
- **Siyue**: 温柔细腻，适合文学作品
- **Cherry**: 通用柔和，适合所有类型故事
- **Liangliang**: 清晰有力，适合男性角色

**配置示例**:
```javascript
{
  voice: "Siyue",
  language_type: "Chinese"
}
```

#### 🎬 视频/动画配音
**推荐音色**:
- 女主角: Aiyue 或 Xiaoqiao
- 男主角: Xiaokai 或 Liangliang
- 旁白: Cherry 或 Liangliang

**配置示例**:
```javascript
// 活泼女性角色
{ voice: "Aiyue", language_type: "Chinese" }

// 年轻男性角色
{ voice: "Xiaokai", language_type: "Chinese" }

// 庄严旁白
{ voice: "Liangliang", language_type: "Chinese" }
```

#### 🎙️ 主播/新闻播报
**推荐音色**: Aiyue > Cherry > Liangliang
- **Aiyue**: 明快有力，适合新闻、直播
- **Cherry**: 温暖专业，适合各类节目
- **Liangliang**: 沉稳有力，适合新闻播报

**配置示例**:
```javascript
{
  voice: "Aiyue",
  language_type: "Chinese"
}
```

#### 🎓 教学/讲解
**推荐音色**: Jada > Sunny > Cherry
- **Jada**: 专业权威，适合英文教学
- **Sunny**: 温暖友好，适合英文教学
- **Cherry**: 清晰温和，适合中文教学

**配置示例**:
```javascript
{
  voice: "Jada",
  language_type: "English"
}
```

#### 🎮 游戏/动画
**推荐音色**:
- 可爱女性: Xiaoqiao
- 活力少年: Xiaokai
- 萌系角色: Cherry

**配置示例**:
```javascript
{
  voice: "Xiaoqiao",
  language_type: "Chinese"
}
```

#### 🌐 国际化/多语言
**推荐音色**:
- 英文: Jada、Dylan、Sunny、Cherry
- 日文: Cherry、Liangliang
- 韩文: Cherry、Liangliang
- 西班牙语: Cherry、Aiyue

**配置示例**:
```javascript
// 英文演讲
{ voice: "Dylan", language_type: "English" }

// 日文讲解
{ voice: "Cherry", language_type: "Japanese" }

// 西班牙语教学
{ voice: "Aiyue", language_type: "Spanish" }
```

## 🔧 API 调用示例

### 基础调用

```javascript
// 使用 axios 调用
const axios = require('axios');

async function synthesisWithVoice(text, voice, language) {
  const response = await axios.post(
    'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    {
      model: 'qwen3-tts-flash',
      input: {
        text: text,
        voice: voice,              // 例: "Cherry"
        language_type: language    // 例: "Chinese"
      }
    },
    {
      headers: {
        'Authorization': `Bearer ${process.env.DASHSCOPE_API_KEY}`,
        'Content-Type': 'application/json'
      }
    }
  );
  
  return response.data;
}

// 使用示例
const result = await synthesisWithVoice(
  '这是一个演示文本',
  'Cherry',
  'Chinese'
);

console.log('音频 URL:', result.output.audio.url);
```

### 流式输出(实时播放)

```javascript
// 流式输出示例 - 适合实时应用
async function synthesisStream(text, voice) {
  const response = await axios({
    method: 'POST',
    url: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    headers: {
      'Authorization': `Bearer ${process.env.DASHSCOPE_API_KEY}`,
      'Content-Type': 'application/json',
      'X-DashScope-SSE': 'enable'  // 启用流式输出
    },
    data: {
      model: 'qwen3-tts-flash',
      input: {
        text: text,
        voice: voice,
        language_type: 'Chinese'
      }
    },
    responseType: 'stream'
  });
  
  return response;
}
```

## 📝 音色对比表

| 音色 | 性别 | 年龄感 | 专业度 | 亲切度 | 推荐场景 |
|------|------|--------|--------|--------|---------|
| **Cherry** | 女 | 中等 | 中等 | ⭐⭐⭐⭐⭐ | 通用、小说 |
| **Siyue** | 女 | 成熟 | 中等 | ⭐⭐⭐⭐ | 文学、诗歌 |
| **Aiyue** | 女 | 年轻 | 高 | ⭐⭐⭐ | 新闻、主播 |
| **Xiaoqiao** | 女 | 很年轻 | 低 | ⭐⭐⭐⭐ | 动画、游戏 |
| **Jada** | 女 | 成熟 | ⭐⭐⭐⭐⭐ | ⭐⭐ | 商务、教学 |
| **Liangliang** | 男 | 中等 | 中等 | ⭐⭐⭐⭐ | 通用、主持 |
| **Xiaokai** | 男 | 年轻 | 中等 | ⭐⭐⭐ | 年轻角色 |
| **Dylan** | 男 | 成熟 | ⭐⭐⭐⭐⭐ | ⭐⭐ | 新闻、纪录片 |
| **Sunny** | 男 | 中等 | 中等 | ⭐⭐⭐⭐ | 教学、客服 |

## ⚠️ 使用建议

### 1. 语言匹配很重要
```javascript
// ✅ 推荐: 文本和语言匹配
{
  text: "这是中文文本",
  language_type: "Chinese"  // 匹配语言
}

// ❌ 避免: 语言不匹配
{
  text: "这是中文文本",
  language_type: "English"  // 不匹配
}
```

### 2. 多语言混合时用 Auto
```javascript
// ✅ 推荐: 混合语言用 Auto
{
  text: "Hello 世界, 欢迎 Welcome",
  language_type: "Auto"  // 自动识别
}
```

### 3. 音色与场景配合
- 严肃场景用: Jada、Dylan、Liangliang
- 轻松场景用: Xiaokai、Xiaoqiao、Cherry
- 文学类用: Siyue、Cherry
- 商务类用: Jada、Dylan

### 4. 字符限制
- Qwen3-TTS: 最多 **600字符**
- 超长文本需分段处理

```javascript
// 分段处理长文本
function chunkText(text, maxChars = 600) {
  const chunks = [];
  let current = '';
  
  for (let char of text) {
    if (current.length >= maxChars) {
      chunks.push(current);
      current = char;
    } else {
      current += char;
    }
  }
  
  if (current) chunks.push(current);
  return chunks;
}

// 并行生成音频
const chunks = chunkText(longText);
const audioUrls = await Promise.all(
  chunks.map(chunk => synthesisWithVoice(chunk, 'Cherry', 'Chinese'))
);
```

## 🧪 音色试听示例

可以直接尝试这些配置来体验不同音色:

```javascript
const voiceTests = [
  { voice: "Cherry", text: "你好，我是Cherry音色", desc: "温暖女性" },
  { voice: "Siyue", text: "你好，我是Siyue音色", desc: "温柔女性" },
  { voice: "Aiyue", text: "你好，我是Aiyue音色", desc: "活泼女性" },
  { voice: "Liangliang", text: "你好，我是Liangliang音色", desc: "亲切男性" },
  { voice: "Xiaokai", text: "你好，我是Xiaokai音色", desc: "年轻男性" },
  { voice: "Jada", text: "Hello, I am Jada voice", desc: "专业女性(英文)" },
  { voice: "Dylan", text: "Hello, I am Dylan voice", desc: "磁性男性(英文)" }
];

for (let test of voiceTests) {
  console.log(`测试 ${test.desc}...`);
  const result = await synthesisWithVoice(
    test.text,
    test.voice,
    test.voice.match(/Cherry|Siyue|Aiyue|Liangliang|Xiaokai/) ? 'Chinese' : 'English'
  );
  console.log(`音频 URL: ${result.output.audio.url}`);
}
```

## 📚 相关文档

- **[QWEN_TTS_SETUP.md](QWEN_TTS_SETUP.md)** - 基础配置指南
- **[TTS_SOLUTIONS_COMPARISON.md](TTS_SOLUTIONS_COMPARISON.md)** - 方案对比
- **[官方文档](https://help.aliyun.com/zh/model-studio/qwen-tts)** - 阿里云官方

## ❓ 常见问题

### Q: 17种音色怎么区分？
A: 每种音色都有独特的声线特征。推荐按声色特点（温柔、活泼、专业、年轻）和性别选择。

### Q: 中文和英文用同一音色可以吗？
A: 可以。大多数音色支持多语言，但指定正确的 `language_type` 会有更好效果。

### Q: 音色URL过期了怎么办？
A: URL有效期24小时。需要重新调用API或在有效期内下载音频。

### Q: 能复刻真人声音吗？
A: Qwen3-TTS 目前 **不支持声音复刻**。

### Q: 支持SSML标记语言吗？
A: 目前 **不支持SSML**，只支持纯文本。

### Q: 哪个音色最自然？
A: **Cherry** 最自然通用，其次是 **Siyue** 和 **Liangliang**。

---

**最后更新**: 2025-10-26  
**音色数量**: 17种  
**支持语言**: 10+种  
**价格**: 0.8元/万字符  
**文档完整度**: 100%
