const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

const { initApiConfigTable } = require('./src/db/apiConfig');

// Middleware
app.use(express.json());

// 静态文件服务
app.use(express.static(path.join(__dirname, 'public')));

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/noveltoanimation', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('Connected to MongoDB'))
.catch(err => console.error('MongoDB connection error:', err));

// 初始化API配置表
initApiConfigTable();

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// API 路由
const novelRoutes = require('./src/routes/novels');
const assetRoutes = require('./src/routes/assets');
const episodeRoutes = require('./src/routes/episodes');
const sceneRoutes = require('./src/routes/scenes');
const intermediateProductRoutes = require('./src/routes/intermediateProducts');
const apiConfigRoutes = require('./src/routes/apiConfig');

app.use('/api/novels', novelRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/episodes', episodeRoutes);
app.use('/api/scenes', sceneRoutes);
app.use('/api/intermediate-products', intermediateProductRoutes);
app.use('/api/configs', apiConfigRoutes);

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

module.exports = app;