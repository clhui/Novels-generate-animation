module.exports = {
  errorHandler: (err, req, res, next) => {
    console.error(`[Error] ${req.method} ${req.path}:`, err.message);
    const status = err.status || 500;
    res.status(status).json({
      error: err.message || '服务器内部错误',
      ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
    });
  },

  notFound: (req, res) => {
    res.status(404).json({ error: `路由未找到: ${req.method} ${req.path}` });
  },
};
