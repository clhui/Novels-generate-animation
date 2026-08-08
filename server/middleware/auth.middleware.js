const config = require('../config');

/**
 * JWT 认证中间件（可选，当前使用简单 API Key 模式）
 * 生产环境应替换为真正的 JWT 验证
 */
function authMiddleware(req, res, next) {
  // 开发环境跳过认证
  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === undefined) {
    return next();
  }

  const authHeader = req.headers.authorization;

  // 无认证头
  if (!authHeader) {
    return res.status(401).json({ error: '未提供认证信息' });
  }

  // Bearer token
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    // 简化验证：检查是否为配置的 JWT secret
    const jwt = require('jsonwebtoken');
    try {
      const decoded = jwt.verify(token, config.jwtSecret);
      req.user = decoded;
      return next();
    } catch {
      return res.status(401).json({ error: 'Token 无效或已过期' });
    }
  }

  // API Key 验证
  if (authHeader.startsWith('ApiKey ')) {
    const key = authHeader.slice(7);
    if (key === config.jwtSecret) {
      return next();
    }
    return res.status(401).json({ error: 'API Key 无效' });
  }

  return res.status(401).json({ error: '不支持的认证方式' });
}

module.exports = authMiddleware;
