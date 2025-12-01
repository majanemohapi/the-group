const express = require('express');
const router = express.Router();
const { auth, db } = require('../utils/firebase-admin');

// Register user
router.post('/register', async (req, res) => {
  try {
    const { email, password, role, name, phone, institutionName, companyName } = req.body;
    
    // Create user in Firebase Auth
    const userRecord = await auth.createUser({
      email,
      password,
      emailVerified: false,
      displayName: name
    });
    
    // Store additional user data in Firestore
    const userData = {
      uid: userRecord.uid,
      email,
      role,
      name,
      phone,
      createdAt: new Date(),
      isVerified: false
    };
    
    // Add role-specific data
    if (role === 'institute') {
      userData.institutionName = institutionName;
      userData.status = 'pending'; // Admin approval needed
    } else if (role === 'company') {
      userData.companyName = companyName;
      userData.status = 'pending'; // Admin approval needed
    } else if (role === 'student') {
      userData.status = 'active';
    }
    
    await db.collection('users').doc(userRecord.uid).set(userData);
    
    // Send email verification
    // Note: In production, implement email sending service
    console.log(`Email verification needed for: ${email}`);
    
    res.status(201).json({
      message: 'User registered successfully. Please verify your email.',
      userId: userRecord.uid
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Login user
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // In a real app, you'd verify credentials properly
    // This is simplified for the skeleton
    const userSnapshot = await db.collection('users')
      .where('email', '==', email)
      .limit(1)
      .get();
    
    if (userSnapshot.empty) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const userDoc = userSnapshot.docs[0];
    const userData = userDoc.data();
    
    // Check if user is approved (for institutes and companies)
    if (userData.role !== 'student' && userData.status !== 'approved') {
      return res.status(401).json({ error: 'Account pending admin approval' });
    }
    
    res.json({
      message: 'Login successful',
      user: {
        uid: userDoc.id,
        ...userData
      }
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Verify email
router.post('/verify-email', async (req, res) => {
  try {
    const { uid } = req.body;
    
    await db.collection('users').doc(uid).update({
      isVerified: true,
      verifiedAt: new Date()
    });
    
    res.json({ message: 'Email verified successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;