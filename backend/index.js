require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/auth', require('./routes/auth'));
app.use('/admin', require('./routes/admin'));
app.use('/company', require('./routes/company'));
app.use('/institute', require('./routes/institute'));
app.use('/student', require('./routes/student'));

// Health check route
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Server is running',
    timestamp: new Date()
  });
});

// Test Firebase route
app.get('/test-firebase', async (req, res) => {
  try {
    const { db } = require('./utils/firebase-admin');
    const testDoc = await db.collection('tests').doc('api_test').set({
      timestamp: new Date(),
      status: 'success',
      message: 'API test successful'
    });
    
    res.json({ 
      success: true, 
      message: 'Firebase connection working!',
      timestamp: new Date()
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`🌐 Health check: http://localhost:${PORT}/health`);
  console.log(`🔧 Firebase test: http://localhost:${PORT}/test-firebase`);
});