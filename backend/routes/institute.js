const express = require('express');
const router = express.Router();
const { db } = require('../utils/firebase-admin');

// Authentication middleware for institute routes
const authenticateInstitute = async (req, res, next) => {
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
    
    // Check if user is an institute and approved
    if (userData.role !== 'institute') {
      return res.status(403).json({ error: 'Institute access required' });
    }

    if (userData.status !== 'approved') {
      return res.status(403).json({ error: 'Institute account not approved' });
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

// Authorization middleware - ensure institute accesses only their data
const authorizeInstituteAccess = (req, res, next) => {
  const requestedInstituteId = req.params.instituteId;
  
  if (requestedInstituteId !== req.user.uid) {
    return res.status(403).json({ error: 'Access denied to other institute data' });
  }
  next();
};

// Apply authentication to all institute routes
router.use(authenticateInstitute);

// Get institute dashboard data - ONLY their own data
router.get('/dashboard/:instituteId', authorizeInstituteAccess, async (req, res) => {
  try {
    const { instituteId } = req.params;
    
    const [coursesSnapshot, applicationsSnapshot, facultiesSnapshot] = await Promise.all([
      db.collection('courses').where('institutionId', '==', instituteId).get(),
      db.collection('applications').where('institutionId', '==', instituteId).get(),
      db.collection('faculties').where('institutionId', '==', instituteId).get()
    ]);
    
    const dashboardData = {
      totalCourses: coursesSnapshot.size,
      totalApplications: applicationsSnapshot.size,
      totalFaculties: facultiesSnapshot.size,
      pendingApplications: applicationsSnapshot.docs.filter(doc => 
        doc.data().status === 'pending'
      ).length,
      approvedApplications: applicationsSnapshot.docs.filter(doc => 
        doc.data().status === 'approved'
      ).length,
      rejectedApplications: applicationsSnapshot.docs.filter(doc => 
        doc.data().status === 'rejected'
      ).length
    };
    
    res.json(dashboardData);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get courses for institute - ONLY their courses
router.get('/:instituteId/courses', authorizeInstituteAccess, async (req, res) => {
  try {
    const { instituteId } = req.params;
    
    const coursesSnapshot = await db.collection('courses')
      .where('institutionId', '==', instituteId)
      .get();
    
    const courses = coursesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    res.json(courses);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new course - ONLY for their institute
router.post('/:instituteId/courses', authorizeInstituteAccess, async (req, res) => {
  try {
    const { instituteId } = req.params;
    const { name, description, duration, minimumGrade, fees, facultyId } = req.body;
    
    // Validate required fields
    if (!name || !description || !minimumGrade) {
      return res.status(400).json({ error: 'Name, description, and minimum grade are required' });
    }
    
    // Verify faculty belongs to this institute if provided
    if (facultyId) {
      const facultyDoc = await db.collection('faculties').doc(facultyId).get();
      if (!facultyDoc.exists || facultyDoc.data().institutionId !== instituteId) {
        return res.status(400).json({ error: 'Invalid faculty' });
      }
    }
    
    const courseData = {
      name,
      description,
      duration,
      minimumGrade: parseFloat(minimumGrade),
      fees: fees ? parseFloat(fees) : 0,
      institutionId: instituteId,
      facultyId: facultyId || null,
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

// Get applications for institute - ONLY their applications
router.get('/:instituteId/applications', authorizeInstituteAccess, async (req, res) => {
  try {
    const { instituteId } = req.params;
    
    const applicationsSnapshot = await db.collection('applications')
      .where('institutionId', '==', instituteId)
      .get();
    
    const applications = await Promise.all(
      applicationsSnapshot.docs.map(async (doc) => {
        const application = doc.data();
        const studentDoc = await db.collection('students').doc(application.studentId).get();
        const courseDoc = await db.collection('courses').doc(application.courseId).get();
        
        return {
          id: doc.id,
          ...application,
          student: studentDoc.exists ? { id: studentDoc.id, ...studentDoc.data() } : null,
          course: courseDoc.exists ? { id: courseDoc.id, ...courseDoc.data() } : null
        };
      })
    );
    
    res.json(applications);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update application status - ONLY their applications
router.patch('/applications/:applicationId', async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { status } = req.body;
    
    if (!['pending', 'approved', 'rejected', 'admitted', 'waiting_list'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    // Verify application belongs to this institute
    const applicationDoc = await db.collection('applications').doc(applicationId).get();
    if (!applicationDoc.exists) {
      return res.status(404).json({ error: 'Application not found' });
    }
    
    const application = applicationDoc.data();
    if (application.institutionId !== req.user.uid) {
      return res.status(403).json({ error: 'Access denied to other institute applications' });
    }
    
    await db.collection('applications').doc(applicationId).update({
      status,
      updatedAt: new Date(),
      reviewedAt: new Date(),
      reviewedBy: req.user.uid
    });
    
    // Create notification for student
    await db.collection('notifications').add({
      studentId: application.studentId,
      type: 'application_update',
      message: `Your application for ${application.courseName || 'course'} has been ${status}`,
      applicationId: applicationId,
      createdAt: new Date(),
      isRead: false
    });
    
    // If admitted, check if student is already admitted elsewhere
    if (status === 'admitted') {
      const otherAdmissionsSnapshot = await db.collection('applications')
        .where('studentId', '==', application.studentId)
        .where('status', '==', 'admitted')
        .get();
      
      if (otherAdmissionsSnapshot.size > 1) {
        // Student has multiple admissions - notify to choose one
        await db.collection('notifications').add({
          studentId: application.studentId,
          type: 'multiple_admissions',
          message: 'You have been admitted to multiple institutions. Please choose one.',
          createdAt: new Date(),
          isRead: false
        });
      }
    }
    
    res.json({ message: `Application ${status} successfully` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Publish admissions - ONLY their courses
router.post('/:instituteId/publish-admissions', authorizeInstituteAccess, async (req, res) => {
  try {
    const { instituteId } = req.params;
    const { courseId } = req.body;
    
    if (!courseId) {
      return res.status(400).json({ error: 'Course ID is required' });
    }
    
    // Verify course belongs to this institute
    const courseDoc = await db.collection('courses').doc(courseId).get();
    if (!courseDoc.exists || courseDoc.data().institutionId !== instituteId) {
      return res.status(400).json({ error: 'Invalid course' });
    }
    
    // Update all applications for this course to published
    const applicationsSnapshot = await db.collection('applications')
      .where('institutionId', '==', instituteId)
      .where('courseId', '==', courseId)
      .get();
    
    const batch = db.batch();
    
    applicationsSnapshot.docs.forEach(doc => {
      batch.update(doc.ref, {
        resultsPublished: true,
        resultsPublishedAt: new Date(),
        publishedBy: req.user.uid
      });
    });
    
    await batch.commit();
    
    // Create notifications for all students
    const notificationPromises = applicationsSnapshot.docs.map(doc => {
      const application = doc.data();
      return db.collection('notifications').add({
        studentId: application.studentId,
        type: 'results_published',
        message: `Admission results for ${courseDoc.data().name} have been published`,
        courseId: courseId,
        applicationId: doc.id,
        createdAt: new Date(),
        isRead: false
      });
    });
    
    await Promise.all(notificationPromises);
    
    res.json({ 
      message: 'Admissions published successfully',
      publishedApplications: applicationsSnapshot.size
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get institute profile - ONLY their profile
router.get('/:instituteId/profile', authorizeInstituteAccess, async (req, res) => {
  try {
    const { instituteId } = req.params;
    
    const instituteDoc = await db.collection('institutes').doc(instituteId).get();
    
    if (!instituteDoc.exists) {
      return res.status(404).json({ error: 'Institute not found' });
    }
    
    res.json({
      id: instituteDoc.id,
      ...instituteDoc.data()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update institute profile - ONLY their profile
router.put('/:instituteId/profile', authorizeInstituteAccess, async (req, res) => {
  try {
    const { instituteId } = req.params;
    const { institutionName, location, description, phone, website } = req.body;
    
    // Validate required fields
    if (!institutionName) {
      return res.status(400).json({ error: 'Institution name is required' });
    }
    
    await db.collection('institutes').doc(instituteId).update({
      institutionName,
      location,
      description,
      phone,
      website,
      updatedAt: new Date()
    });
    
    // Also update user document if needed
    await db.collection('users').doc(instituteId).update({
      fullName: institutionName,
      updatedAt: new Date()
    });
    
    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;