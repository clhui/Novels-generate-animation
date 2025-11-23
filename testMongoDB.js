const mongoose = require('mongoose');
require('dotenv').config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/noveltoanimation', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('Connected to MongoDB successfully');
  mongoose.connection.close();
})
.catch(err => {
  console.error('MongoDB connection error:', err);
  process.exit(1);
});

console.log('Attempting to connect to MongoDB...');