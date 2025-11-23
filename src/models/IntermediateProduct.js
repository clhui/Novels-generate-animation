const mongoose = require('mongoose');

const intermediateProductSchema = new mongoose.Schema({
  // 关联的小说ID
  novelId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Novel',
    required: true
  },
  // 关联的剧集ID（可选）
  episodeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Episode'
  },
  // 关联的分镜头ID（可选）
  sceneId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Scene'
  },
  // 中间产物类型
  type: {
    type: String,
    required: true,
    enum: [
      'novel_analysis',     // 小说分析结果
      'asset_extraction',   // 素材提取结果
      'episode_split',      // 剧集分割结果
      'scene_extraction',   // 分镜头提取结果
      'prompt_generation',  // 提示词生成结果
      'concept_image',      // 概念图
      'scene_video',        // 分镜头视频
      'final_animation',    // 最终动画
      'other'               // 其他类型
    ]
  },
  // 中间产物名称
  name: {
    type: String,
    required: true,
    trim: true
  },
  // 中间产物描述
  description: {
    type: String
  },
  // 中间产物内容（JSON格式存储）
  content: {
    type: mongoose.Schema.Types.Mixed
  },
  // 文件路径（如果产物是文件）
  filePath: {
    type: String
  },
  // 文件类型
  fileType: {
    type: String,
    enum: ['json', 'image', 'audio', 'video', 'text', 'other']
  },
  // 版本号
  version: {
    type: Number,
    default: 1
  },
  // 元数据
  metadata: {
    type: Map,
    of: String
  },
  // 创建时间
  createdAt: {
    type: Date,
    default: Date.now
  },
  // 更新时间
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

intermediateProductSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('IntermediateProduct', intermediateProductSchema);