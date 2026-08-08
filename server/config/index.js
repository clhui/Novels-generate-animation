require('dotenv').config({ path: '../.env' });

module.exports = {
  port: process.env.PORT || 3002,
  dbPath: process.env.DB_PATH || '../data/novels.db',
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/novel-animation',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret',
  uploadDir: process.env.UPLOAD_DIR || '../uploads',
  downloadDir: process.env.DOWNLOAD_DIR || '../downloads',
  publicDir: process.env.PUBLIC_DIR || '../public',
};
