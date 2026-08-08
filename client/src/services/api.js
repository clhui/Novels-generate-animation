import axios from 'axios';

const api = axios.create({
  baseURL: '/',
  timeout: 300000, // 5 分钟超时（AI 生成可能较慢）
  headers: { 'Content-Type': 'application/json' },
});

// 响应拦截：统一错误处理
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const msg = err.response?.data?.error || err.message || '请求失败';
    console.error('[API Error]', msg);
    return Promise.reject(err);
  }
);

export default api;
