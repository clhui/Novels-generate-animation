# ⚡ 性能优化指南

**版本**: 1.0  
**创建日期**: 2025-12-26  
**目标**: 实现优秀的Web应用性能

---

## 📊 性能基准线

### 目标指标 (Google Web Vitals)

| 指标 | 良好 | 需要改进 | 差 |
|------|------|---------|-----|
| 首屏绘制(FCP) | < 1.8s | 1.8-3s | > 3s |
| 最大内容绘制(LCP) | < 2.5s | 2.5-4s | > 4s |
| 累积布局偏移(CLS) | < 0.1 | 0.1-0.25 | > 0.25 |
| 首次输入延迟(FID) | < 100ms | 100-300ms | > 300ms |
| 交互到绘制(INP) | < 200ms | 200-500ms | > 500ms |

### 应用性能目标

| 指标 | 目标值 | 检查方法 |
|------|--------|---------|
| 页面初始加载 | < 2s | DevTools Network |
| API 平均响应 | < 500ms | Network Waterfall |
| 每个API调用 | < 1s | 后端日志 |
| 内存占用 | < 50MB | DevTools Memory |
| CPU使用率 | < 30% | 任务管理器 |

---

## 🗂️ 1. 缓存策略优化

### 1.1 Schema 缓存

#### 现状分析
每次选择适配器都会加载 API Schema，造成不必要的网络请求。

#### 优化方案

**Step 1: 实现 Schema 缓存管理器**

```javascript
// src/utils/schemaCache.js
class SchemaCache {
  constructor() {
    this.cache = new Map();
    this.expireTime = 24 * 60 * 60 * 1000; // 24小时过期
  }

  // 获取缓存
  get(key) {
    const cached = this.cache.get(key);
    if (!cached) return null;

    // 检查是否过期
    if (Date.now() - cached.timestamp > this.expireTime) {
      this.cache.delete(key);
      return null;
    }

    return cached.data;
  }

  // 设置缓存
  set(key, data) {
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });

    // 同时保存到 localStorage
    try {
      localStorage.setItem(`schema_${key}`, JSON.stringify({
        data,
        timestamp: Date.now()
      }));
    } catch (e) {
      console.warn('localStorage 已满或不可用');
    }
  }

  // 清空缓存
  clear() {
    this.cache.clear();
    // 清空 localStorage
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith('schema_')) {
        localStorage.removeItem(key);
      }
    });
  }

  // 从 localStorage 恢复
  restore() {
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith('schema_')) {
        const cached = JSON.parse(localStorage.getItem(key));
        if (cached && Date.now() - cached.timestamp < this.expireTime) {
          const cacheKey = key.replace('schema_', '');
          this.cache.set(cacheKey, cached);
        }
      }
    });
  }
}

const schemaCache = new SchemaCache();
```

**Step 2: 集成到适配器选择**

```javascript
// public/js/adapter-integration.js 修改

async selectAdapter(adapterName) {
  const btn = document.querySelector(`[data-adapter="${adapterName}"]`);
  if (!btn) return;

  // 更新按钮状态
  document.querySelectorAll('.adapter-btn').forEach(b => {
    b.classList.remove('active');
  });
  btn.classList.add('active');
  this.currentAdapter = adapterName;

  // 显示加载状态
  const formContainer = document.getElementById('adapter-form-container');
  formContainer.innerHTML = '<div class="loading">加载表单中...</div>';

  try {
    // 优先从缓存读取
    let schema = schemaCache.get(adapterName);
    
    if (!schema) {
      // 缓存未命中，从服务器加载
      const response = await fetch(`/api/adapters/schema/${adapterName}`);
      schema = await response.json();
      
      // 保存到缓存
      schemaCache.set(adapterName, schema);
    }

    // 使用 schema 渲染表单
    this.renderForm(schema);
  } catch (error) {
    console.error('加载适配器失败:', error);
    this.showAlert('加载适配器失败', 'error');
  }
}
```

#### 性能收益
- ⏱️ 减少 80% API 调用（预期）
- 🚀 页面响应速度提升 1-2秒
- 💾 内存占用增加 < 1MB

---

### 1.2 配置缓存优化

#### 现状分析
配置历史频繁从服务器加载。

#### 优化方案

```javascript
// public/js/configurationManager.js 修改

class ConfigurationManager {
  constructor() {
    this.cache = new Map();
    this.cacheMaxSize = 50; // 最多缓存50个配置
  }

  // 获取配置列表（使用缓存）
  async getConfigurations(adapter) {
    const cacheKey = `configs_${adapter}`;
    
    // 尝试从内存缓存读取
    if (this.cache.has(cacheKey)) {
      console.log('从内存缓存读取配置列表');
      return this.cache.get(cacheKey);
    }

    // 从 localStorage 读取
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      const configs = JSON.parse(cached);
      this.cache.set(cacheKey, configs);
      return configs;
    }

    // 都没有则初始化为空
    return [];
  }

  // 保存配置（同时更新缓存）
  saveConfiguration(adapter, config) {
    const cacheKey = `configs_${adapter}`;
    const configs = this.getConfigurations(adapter) || [];
    
    // 添加配置ID和时间戳
    config.id = `config_${Date.now()}`;
    config.timestamp = new Date().toISOString();
    
    configs.push(config);
    
    // 限制缓存大小
    if (configs.length > this.cacheMaxSize) {
      configs.shift(); // 删除最旧的配置
    }

    // 更新缓存
    this.cache.set(cacheKey, configs);
    localStorage.setItem(cacheKey, JSON.stringify(configs));

    return config.id;
  }

  // 清理过期缓存
  cleanExpiredCache() {
    const maxAge = 30 * 24 * 60 * 60 * 1000; // 30天
    const now = Date.now();

    Object.keys(localStorage).forEach(key => {
      if (key.startsWith('configs_')) {
        const cached = JSON.parse(localStorage.getItem(key));
        const filtered = cached.filter(config => {
          const age = now - new Date(config.timestamp).getTime();
          return age < maxAge;
        });

        if (filtered.length < cached.length) {
          localStorage.setItem(key, JSON.stringify(filtered));
          console.log(`清理过期配置: ${cached.length - filtered.length} 个`);
        }
      }
    });
  }
}
```

---

## ⚙️ 2. API 响应优化

### 2.1 请求超时和重试

#### 优化方案

```javascript
// src/utils/apiClient.js

class APIClient {
  constructor(options = {}) {
    this.timeout = options.timeout || 5000;
    this.retries = options.retries || 3;
    this.retryDelay = options.retryDelay || 1000;
  }

  // 带超时的 fetch
  async fetchWithTimeout(url, options = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error(`请求超时 (${this.timeout}ms)`);
      }
      throw error;
    }
  }

  // 带重试的 fetch
  async fetchWithRetry(url, options = {}) {
    let lastError;

    for (let attempt = 1; attempt <= this.retries; attempt++) {
      try {
        console.log(`API 请求 (尝试 ${attempt}/${this.retries}): ${url}`);
        const response = await this.fetchWithTimeout(url, options);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        return response;
      } catch (error) {
        lastError = error;
        console.warn(`API 请求失败: ${error.message}`);

        if (attempt < this.retries) {
          // 指数退避: 第2次等1秒，第3次等2秒
          const delay = this.retryDelay * Math.pow(2, attempt - 1);
          console.log(`${delay}ms 后重试...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError;
  }

  // 高级 API 调用
  async call(url, options = {}) {
    try {
      const response = await this.fetchWithRetry(url, options);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('API 调用失败:', error);
      throw error;
    }
  }
}

const apiClient = new APIClient({
  timeout: 5000,
  retries: 3,
  retryDelay: 1000
});
```

#### 集成示例

```javascript
// 在适配器选择时使用
const schema = await apiClient.call(`/api/adapters/schema/${adapterName}`);
```

---

### 2.2 请求批量处理

#### 优化方案（可选）

```javascript
// src/utils/batchRequests.js

class BatchRequestManager {
  constructor(batchSize = 5, batchDelay = 100) {
    this.batchSize = batchSize;
    this.batchDelay = batchDelay;
    this.queue = [];
    this.processing = false;
  }

  // 添加请求到队列
  addRequest(url, options = {}) {
    return new Promise((resolve, reject) => {
      this.queue.push({ url, options, resolve, reject });
      this.processBatch();
    });
  }

  // 处理一批请求
  async processBatch() {
    if (this.processing || this.queue.length === 0) return;

    this.processing = true;
    const batch = this.queue.splice(0, this.batchSize);

    try {
      // 并发执行该批次中的所有请求
      const promises = batch.map(({ url, options }) =>
        fetch(url, options).then(r => r.json())
      );

      const results = await Promise.all(promises);

      // 为每个请求的 Promise 解决
      batch.forEach((item, index) => {
        item.resolve(results[index]);
      });
    } catch (error) {
      // 处理错误
      batch.forEach(item => {
        item.reject(error);
      });
    }

    this.processing = false;

    // 如果还有请求，继续处理
    if (this.queue.length > 0) {
      setTimeout(() => this.processBatch(), this.batchDelay);
    }
  }
}

const batchManager = new BatchRequestManager(5, 100);
```

---

## 🎨 3. 前端性能优化

### 3.1 代码分割和懒加载

#### 优化方案

```html
<!-- 动态加载脚本 -->
<script>
  // 关键路径脚本同步加载
  document.write('<script src="/js/critical.js"><\/script>');

  // 非关键脚本延迟加载
  window.addEventListener('load', () => {
    const script = document.createElement('script');
    script.src = '/js/analytics.js';
    script.defer = true;
    document.body.appendChild(script);
  });

  // 按需加载表单引擎
  async function loadFormEngine() {
    if (!window.AdapterFormEngine) {
      const script = document.createElement('script');
      script.src = '/js/adapter-form-engine.js';
      await new Promise(resolve => {
        script.onload = resolve;
        document.head.appendChild(script);
      });
    }
    return window.AdapterFormEngine;
  }
</script>
```

### 3.2 事件委托优化

#### 优化方案

```javascript
// 不推荐：为每个按钮添加监听器
document.querySelectorAll('.adapter-btn').forEach(btn => {
  btn.addEventListener('click', handleClick);
});

// 推荐：使用事件委托
document.getElementById('adapter-container').addEventListener('click', (e) => {
  if (e.target.classList.contains('adapter-btn')) {
    handleClick(e);
  }
});
```

### 3.3 DOM 优化

#### 优化方案

```javascript
// 批量 DOM 更新 - 使用 DocumentFragment
function addManyElements(container, items) {
  // 不推荐：逐个添加（导致多次重排）
  // items.forEach(item => {
  //   const el = document.createElement('div');
  //   el.textContent = item;
  //   container.appendChild(el);
  // });

  // 推荐：使用 DocumentFragment 
  const fragment = document.createDocumentFragment();
  items.forEach(item => {
    const el = document.createElement('div');
    el.textContent = item;
    fragment.appendChild(el);
  });
  container.appendChild(fragment);
}

// 读写分离 - 避免布局抖动（Layout Thrashing）
function optimizedBatchUpdate(elements) {
  // 不推荐：交替读写 DOM
  // elements.forEach(el => {
  //   el.style.width = el.offsetWidth + 10 + 'px'; // 读
  //   el.textContent = 'updated'; // 写
  // });

  // 推荐：先读后写
  const widths = elements.map(el => el.offsetWidth); // 批量读取
  elements.forEach((el, i) => {
    el.style.width = (widths[i] + 10) + 'px';
    el.textContent = 'updated';
  });
}
```

### 3.4 内存管理

#### 优化方案

```javascript
class PageManager {
  constructor() {
    this.listeners = new Map();
  }

  // 添加事件监听器
  addEventListener(element, event, handler) {
    if (!this.listeners.has(element)) {
      this.listeners.set(element, []);
    }
    element.addEventListener(event, handler);
    this.listeners.get(element).push({ event, handler });
  }

  // 清理所有监听器
  cleanup() {
    this.listeners.forEach((listeners, element) => {
      listeners.forEach(({ event, handler }) => {
        element.removeEventListener(event, handler);
      });
    });
    this.listeners.clear();

    // 清空全局变量
    if (window.tempData) {
      window.tempData = null;
    }
  }
}

// 页面卸载时清理
window.addEventListener('beforeunload', () => {
  pageManager.cleanup();
});
```

---

## 📊 4. 网络优化

### 4.1 资源压缩

#### 服务器配置（server-simple.js）

```javascript
const compression = require('compression');

app.use(compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  level: 6 // 平衡压缩比和速度
}));

// 启用 GZIP 压缩后预期：
// JavaScript: 100KB → 30KB (70% 节省)
// HTML: 50KB → 15KB (70% 节省)
// JSON: 200KB → 60KB (70% 节省)
```

### 4.2 缓存头优化

```javascript
// 静态资源缓存
app.use(express.static('public', {
  maxAge: '1d',
  etag: false
}));

// API 响应缓存头
app.get('/api/adapters/schema/:name', (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=86400'); // 24小时
  res.setHeader('ETag', generateETag(data));
  res.json(data);
});
```

---

## 🧪 5. 性能监控

### 5.1 性能测试脚本

```javascript
// public/js/performance-monitor.js

class PerformanceMonitor {
  // 测量 API 响应时间
  static async measureAPI(url, options = {}) {
    const start = performance.now();
    try {
      const response = await fetch(url, options);
      const data = await response.json();
      const duration = performance.now() - start;
      
      console.log(`API: ${url} - ${duration.toFixed(2)}ms`);
      
      return {
        status: 'success',
        duration,
        data
      };
    } catch (error) {
      const duration = performance.now() - start;
      console.error(`API: ${url} - 失败 (${duration.toFixed(2)}ms)`);
      return {
        status: 'error',
        duration,
        error
      };
    }
  }

  // 获取页面性能指标
  static getMetrics() {
    const metrics = performance.getEntriesByType('navigation')[0];
    return {
      FCP: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      LCP: performance.getEntriesByType('largest-contentful-paint').pop()?.startTime,
      DNS: metrics.domainLookupEnd - metrics.domainLookupStart,
      TCP: metrics.connectEnd - metrics.connectStart,
      Request: metrics.responseStart - metrics.requestStart,
      Response: metrics.responseEnd - metrics.responseStart,
      DOM: metrics.domContentLoadedEventEnd - metrics.domContentLoadedEventStart,
      Load: metrics.loadEventEnd - metrics.loadEventStart,
      Total: metrics.loadEventEnd - metrics.fetchStart
    };
  }

  // 定期报告性能指标
  static reportMetrics(interval = 60000) {
    setInterval(() => {
      const metrics = this.getMetrics();
      console.log('性能指标:', metrics);
      
      // 可发送到分析服务
      // analytics.track('page_metrics', metrics);
    }, interval);
  }
}

// 在页面加载完成后报告
window.addEventListener('load', () => {
  const metrics = PerformanceMonitor.getMetrics();
  console.log('页面性能:', metrics);
});
```

### 5.2 性能基准报告

```javascript
// 在浏览器控制台运行以生成报告
async function generatePerformanceReport() {
  const metrics = PerformanceMonitor.getMetrics();
  
  console.table({
    'DNS查询': `${metrics.DNS.toFixed(0)}ms`,
    'TCP连接': `${metrics.TCP.toFixed(0)}ms`,
    '请求时间': `${metrics.Request.toFixed(0)}ms`,
    '响应时间': `${metrics.Response.toFixed(0)}ms`,
    'DOM处理': `${metrics.DOM.toFixed(0)}ms`,
    '页面加载': `${metrics.Load.toFixed(0)}ms`,
    '总耗时': `${metrics.Total.toFixed(0)}ms`,
  });

  // 测试常见 API
  const apiTests = [
    '/api/adapters/schema/openai',
    '/api/workflows',
    '/api/presets'
  ];

  console.log('\nAPI 响应时间:');
  for (const url of apiTests) {
    const result = await PerformanceMonitor.measureAPI(url);
    console.log(`${url}: ${result.duration.toFixed(2)}ms`);
  }
}

// 执行报告
generatePerformanceReport();
```

---

## ✅ 优化检查清单

### 页面加载优化
- [ ] 脚本放在 `</body>` 前
- [ ] 关键 CSS 内联
- [ ] 非关键脚本使用 `defer` 或 `async`
- [ ] 启用 Gzip 压缩

### 资源优化
- [ ] 图片压缩和优化
- [ ] 使用现代图片格式 (WebP)
- [ ] CSS 最小化
- [ ] JavaScript 最小化

### 缓存优化
- [ ] 设置合适的缓存头
- [ ] 实现 Schema 缓存
- [ ] 实现配置缓存
- [ ] 使用 Service Worker (可选)

### API 优化
- [ ] 实现请求超时
- [ ] 实现请求重试
- [ ] 批量加载 (可选)
- [ ] 缓存 API 响应

### 前端优化
- [ ] 事件委托
- [ ] DOM 批量更新
- [ ] 及时清理监听器
- [ ] 避免内存泄漏

---

## 📈 预期收益

实施以上优化后，预期获得的性能提升：

| 优化项 | 预期提升 |
|--------|---------|
| Schema 缓存 | ⬇️ 80% API调用 |
| 请求优化 | ⬇️ 失败率到 <5% |
| 代码分割 | ⬇️ 首屏加载 20% |
| DOM 优化 | ⬆️ 交互响应 30% |
| 网络压缩 | ⬇️ 资源大小 70% |
| 总体 | ⬆️ 用户体验 50% |

---

**版本历史**:
- v1.0 (2025-12-26): 初始版本

**下次更新**: 完成性能优化实施后
