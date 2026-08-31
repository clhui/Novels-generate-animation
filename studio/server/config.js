/**
 * 导演工作台 v3 配置
 */
const path = require('path');

module.exports = {
  port: process.env.PORT || 3100,
  dbPath: path.resolve(__dirname, '../data/studio.db'),
  uploadDir: path.resolve(__dirname, '../data/uploads'),
  downloadDir: path.resolve(__dirname, '../data/downloads'),
  publicDir: path.resolve(__dirname, '../public'),
  clientDistDir: path.resolve(__dirname, '../client-dist'),
  // AI 默认端点
  endpoints: {
    openai: 'https://api.openai.com/v1',
    deepseek: 'https://api.deepseek.com/v1',
    alibaba: 'https://dashscope.aliyuncs.com',
    anthropic: 'https://api.anthropic.com',
  },
};
