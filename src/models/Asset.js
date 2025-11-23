const mongoose = require('mongoose');

const assetSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    required: true,
    enum: ['image', 'audio', 'video', 'character', 'scene', 'item', 'music']
  },
  description: {
    type: String
  },
  prompt: {
    type: String
  },
  filePath: {
    type: String
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AssetCategory'
  },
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

assetSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Asset', assetSchema);