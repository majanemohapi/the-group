const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

// Check if serviceAccountKey.json exists
const serviceAccountPath = path.join(__dirname, '../serviceAccountKey.json');

console.log('🔍 Looking for serviceAccountKey.json at:', serviceAccountPath);

if (fs.existsSync(serviceAccountPath)) {
  try {
    console.log('✅ serviceAccountKey.json found!');
    const serviceAccount = require(serviceAccountPath);
    
    console.log('🔄 Initializing Firebase Admin...');
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      databaseURL: `https://${serviceAccount.project_id}.firebaseio.com`,
      storageBucket: `${serviceAccount.project_id}.appspot.com`
    });
    
    console.log('✅ Firebase Admin initialized successfully!');
    console.log(`🏢 Project: ${serviceAccount.project_id}`);
    console.log(`📧 Service Account: ${serviceAccount.client_email}`);
    
  } catch (error) {
    console.error('❌ Error initializing Firebase Admin:', error.message);
    console.error('💡 Check if serviceAccountKey.json is valid JSON');
    process.exit(1);
  }
} else {
  console.error('❌ serviceAccountKey.json not found at:', serviceAccountPath);
  console.log('💡 Please make sure the file exists in the backend folder');
  process.exit(1);
}

const db = admin.firestore();
const auth = admin.auth();
const bucket = admin.storage().bucket();

// Test Firebase connection
const testFirebaseConnection = async () => {
  try {
    console.log('🧪 Testing Firebase connection...');
    
    // Test Firestore
    await db.collection('connection_test').doc('server_start').set({
      timestamp: new Date(),
      status: 'connected',
      message: 'Server started successfully'
    });
    console.log('✅ Firestore connection successful');
    
    // Test Auth
    const userList = await auth.listUsers(1);
    console.log('✅ Firebase Auth connection successful');
    
    console.log('🎉 All Firebase services connected!');
    
  } catch (error) {
    console.error('❌ Firebase connection test failed:', error.message);
  }
};

// Run connection test
testFirebaseConnection();

module.exports = { admin, db, auth, bucket };