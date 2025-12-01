const express = require('express');
const router = express.Router();
const { db } = require('../utils/firebase-admin');

// Authentication middleware for admin routes
const authenticateAdmin = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split('Bearer ')[1];
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    // Verify token and get user data
    const admin = require('firebase-admin');
    const decodedToken = await admin.auth().verifyIdToken(token);
    const userDoc = await db.collection('users').doc(decodedToken.uid).get();
    
    if (!userDoc.exists) {
      return res.status(401).json({ error: 'User not found' });
    }

    const userData = userDoc.data();
    
    // Check if user is admin
    if (userData.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    req.user = {
      uid: decodedToken.uid,
      ...userData
    };
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Apply authentication to all admin routes
router.use(authenticateAdmin);

// Get all institutions (Admin can see all)
router.get('/institutions', async (req, res) => {
  try {
    const institutionsSnapshot = await db.collection('institutes').get();
    const institutions = institutionsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    res.json(institutions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new institution
router.post('/institutions', async (req, res) => {
  try {
    const { name, location, email, phone, description } = req.body;
    
    const institutionData = {
      name,
      location,
      email,
      phone,
      description,
      createdAt: new Date(),
      status: 'active',
      createdBy: req.user.uid // Track which admin created it
    };
    
    const institutionRef = await db.collection('institutes').add(institutionData);
    
    res.json({
      id: institutionRef.id,
      message: 'Institution added successfully'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add faculty to institution
router.post('/institutions/:institutionId/faculties', async (req, res) => {
  try {
    const { institutionId } = req.params;
    const { name, description } = req.body;
    
    // Verify institution exists
    const institutionDoc = await db.collection('institutes').doc(institutionId).get();
    if (!institutionDoc.exists) {
      return res.status(404).json({ error: 'Institution not found' });
    }
    
    const facultyData = {
      name,
      description,
      institutionId,
      createdAt: new Date(),
      createdBy: req.user.uid
    };
    
    const facultyRef = await db.collection('faculties').add(facultyData);
    
    res.json({
      id: facultyRef.id,
      message: 'Faculty added successfully'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add course to faculty
router.post('/faculties/:facultyId/courses', async (req, res) => {
  try {
    const { facultyId } = req.params;
    const { name, description, duration, minimumGrade, fees } = req.body;
    
    // Verify faculty exists
    const facultyDoc = await db.collection('faculties').doc(facultyId).get();
    if (!facultyDoc.exists) {
      return res.status(404).json({ error: 'Faculty not found' });
    }
    
    const courseData = {
      name,
      description,
      duration,
      minimumGrade: parseFloat(minimumGrade),
      fees: parseFloat(fees),
      facultyId,
      createdAt: new Date(),
      status: 'active',
      createdBy: req.user.uid
    };
    
    const courseRef = await db.collection('courses').add(courseData);
    
    res.json({
      id: courseRef.id,
      message: 'Course added successfully'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manage companies (approve/suspend/delete)
router.patch('/companies/:companyId', async (req, res) => {
  try {
    const { companyId } = req.params;
    const { status } = req.body;
    
    if (!['approved', 'rejected', 'suspended'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    await db.collection('companies').doc(companyId).update({
      status,
      reviewedAt: new Date(),
      reviewedBy: req.user.uid
    });
    
    // Also update user status
    const companyDoc = await db.collection('companies').doc(companyId).get();
    const companyData = companyDoc.data();
    
    if (companyData.uid) {
      await db.collection('users').doc(companyData.uid).update({
        status: status === 'approved' ? 'approved' : status
      });
    }
    
    res.json({ message: `Company ${status} successfully` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manage institutions (approve/suspend/delete)
router.patch('/institutions/:institutionId', async (req, res) => {
  try {
    const { institutionId } = req.params;
    const { status } = req.body;
    
    if (!['approved', 'rejected', 'suspended'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    await db.collection('institutes').doc(institutionId).update({
      status,
      reviewedAt: new Date(),
      reviewedBy: req.user.uid
    });
    
    // Also update user status
    const instituteDoc = await db.collection('institutes').doc(institutionId).get();
    const instituteData = instituteDoc.data();
    
    if (instituteData.uid) {
      await db.collection('users').doc(instituteData.uid).update({
        status: status === 'approved' ? 'approved' : status
      });
    }
    
    res.json({ message: `Institution ${status} successfully` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get system reports
router.get('/reports', async (req, res) => {
  try {
    const [
      studentsSnapshot,
      institutionsSnapshot,
      companiesSnapshot,
      applicationsSnapshot,
      jobsSnapshot
    ] = await Promise.all([
      db.collection('students').get(),
      db.collection('institutes').get(),
      db.collection('companies').get(),
      db.collection('applications').get(),
      db.collection('jobs').get()
    ]);
    
    const reports = {
      totalStudents: studentsSnapshot.size,
      totalInstitutions: institutionsSnapshot.size,
      totalCompanies: companiesSnapshot.size,
      totalApplications: applicationsSnapshot.size,
      totalJobs: jobsSnapshot.size,
      generatedAt: new Date(),
      generatedBy: req.user.uid
    };
    
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get pending approvals
router.get('/pending-approvals', async (req, res) => {
  try {
    const institutesSnapshot = await db.collection('institutes')
      .where('status', '==', 'pending')
      .get();
    
    const companiesSnapshot = await db.collection('companies')
      .where('status', '==', 'pending')
      .get();
    
    const pendingInstitutes = institutesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    const pendingCompanies = companiesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    res.json({
      pendingInstitutes,
      pendingCompanies
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;