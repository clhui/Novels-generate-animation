const mongoose = require('mongoose');

const sceneSchema = new mongoose.Schema({
  episodeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Episode',
    required: true
  },
  sceneNumber: {
    type: Number,
    required: true
  },
  title: {
    type: String,
    trim: true
  },
  description: {
    type: String
  },
  prompt: {
    type: String
  },
  firstFramePrompt: {
    type: String
  },
  firstFrameImage: {
    type: String
  },
  videoPath: {
    type: String
  },
  assets: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Asset'
  }],
  metadata: {
    type: Map,
    of: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

sceneSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Scene', sceneSchema);