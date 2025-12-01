const express = require('express');
const router = express.Router();
const { db } = require('../utils/firebase-admin');
const { filterEligibleCourses, checkApplicationLimit, matchJobsToStudent } = require('../utils/filters');

// Authentication middleware for student routes
const authenticateStudent = async (req, res, next) => {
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
    
    // Check if user is a student
    if (userData.role !== 'student') {
      return res.status(403).json({ error: 'Student access required' });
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

// Authorization middleware - ensure student accesses only their data
const authorizeStudentAccess = (req, res, next) => {
  const requestedStudentId = req.params.studentId;
  
  if (requestedStudentId !== req.user.uid) {
    return res.status(403).json({ error: 'Access denied to other student data' });
  }
  next();
};

// Apply authentication to all student routes
router.use(authenticateStudent);

// Get student dashboard - ONLY their own data
router.get('/dashboard/:studentId', authorizeStudentAccess, async (req, res) => {
  try {
    const { studentId } = req.params;
    
    const [applicationsSnapshot, jobsSnapshot, studentDoc] = await Promise.all([
      db.collection('applications').where('studentId', '==', studentId).get(),
      db.collection('jobs').where('status', '==', 'active').get(),
      db.collection('students').doc(studentId).get()
    ]);
    
    if (!studentDoc.exists) {
      return res.status(404).json({ error: 'Student profile not found' });
    }
    
    const student = studentDoc.data();
    const applications = applicationsSnapshot.docs.map(doc => doc.data());
    const eligibleJobs = await matchJobsToStudent(studentId, jobsSnapshot.docs.map(doc => doc.data()));
    
    const dashboardData = {
      totalApplications: applications.length,
      pendingApplications: applications.filter(app => app.status === 'pending').length,
      admittedApplications: applications.filter(app => app.status === 'admitted').length,
      eligibleJobs: eligibleJobs.length,
      studentProfile: student
    };
    
    res.json(dashboardData);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get eligible courses for student - ONLY their access
router.get('/:studentId/courses', authorizeStudentAccess, async (req, res) => {
  try {
    const { studentId } = req.params;
    
    // Get all active courses
    const coursesSnapshot = await db.collection('courses')
      .where('status', '==', 'active')
      .get();
    
    const courses = coursesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    // Filter eligible courses
    const eligibleCourses = await filterEligibleCourses(studentId, courses);
    
    res.json(eligibleCourses);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Apply for course - ONLY their applications
router.post('/:studentId/apply', authorizeStudentAccess, async (req, res) => {
  try {
    const { studentId } = req.params;
    const { courseId, institutionId } = req.body;
    
    // Validate required fields
    if (!courseId || !institutionId) {
      return res.status(400).json({ error: 'Course ID and Institution ID are required' });
    }
    
    // Verify course exists and is active
    const courseDoc = await db.collection('courses').doc(courseId).get();
    if (!courseDoc.exists || courseDoc.data().status !== 'active') {
      return res.status(400).json({ error: 'Invalid or inactive course' });
    }
    
    // Verify institution exists
    const institutionDoc = await db.collection('institutes').doc(institutionId).get();
    if (!institutionDoc.exists) {
      return res.status(400).json({ error: 'Invalid institution' });
    }
    
    // Check application limit
    const canApply = await checkApplicationLimit(studentId, institutionId);
    if (!canApply) {
      return res.status(400).json({ 
        error: 'You can only apply to maximum 2 courses per institution' 
      });
    }
    
    // Check if already applied to same course
    const existingApplication = await db.collection('applications')
      .where('studentId', '==', studentId)
      .where('courseId', '==', courseId)
      .get();
    
    if (!existingApplication.empty) {
      return res.status(400).json({ 
        error: 'You have already applied to this course' 
      });
    }
    
    const applicationData = {
      studentId,
      courseId,
      institutionId,
      courseName: courseDoc.data().name,
      institutionName: institutionDoc.data().institutionName,
      status: 'pending',
      appliedAt: new Date(),
      resultsPublished: false
    };
    
    const applicationRef = await db.collection('applications').add(applicationData);
    
    res.json({
      id: applicationRef.id,
      message: 'Application submitted successfully'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get application results - ONLY their applications
router.get('/:studentId/applications', authorizeStudentAccess, async (req, res) => {
  try {
    const { studentId } = req.params;
    
    const applicationsSnapshot = await db.collection('applications')
      .where('studentId', '==', studentId)
      .get();
    
    const applications = await Promise.all(
      applicationsSnapshot.docs.map(async (doc) => {
        const application = doc.data();
        const courseDoc = await db.collection('courses').doc(application.courseId).get();
        const institutionDoc = await db.collection('institutes').doc(application.institutionId).get();
        
        return {
          id: doc.id,
          ...application,
          course: courseDoc.exists ? { id: courseDoc.id, ...courseDoc.data() } : null,
          institution: institutionDoc.exists ? { id: institutionDoc.id, ...institutionDoc.data() } : null
        };
      })
    );
    
    res.json(applications);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Upload transcript - ONLY their transcript
router.post('/:studentId/transcript', authorizeStudentAccess, async (req, res) => {
  try {
    const { studentId } = req.params;
    const { gpa, degree, institution, graduationYear, courses } = req.body;
    
    // Validate required fields
    if (!gpa || !degree || !institution || !graduationYear) {
      return res.status(400).json({ error: 'All transcript fields are required' });
    }
    
    // Validate GPA range
    const gpaValue = parseFloat(gpa);
    if (gpaValue < 0 || gpaValue > 4.0) {
      return res.status(400).json({ error: 'GPA must be between 0 and 4.0' });
    }
    
    const transcriptData = {
      studentId,
      gpa: gpaValue,
      degree,
      institution,
      graduationYear: parseInt(graduationYear),
      courses: courses || [],
      uploadedAt: new Date(),
      verified: false
    };
    
    await db.collection('transcripts').doc(studentId).set(transcriptData);
    
    // Update student status to graduate
    await db.collection('students').doc(studentId).update({
      isGraduate: true,
      graduationYear: parseInt(graduationYear),
      degree,
      updatedAt: new Date()
    });
    
    res.json({ message: 'Transcript uploaded successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get matched jobs - ONLY their access
router.get('/:studentId/jobs', authorizeStudentAccess, async (req, res) => {
  try {
    const { studentId } = req.params;
    
    // Check if student is graduate
    const studentDoc = await db.collection('students').doc(studentId).get();
    if (!studentDoc.exists || !studentDoc.data().isGraduate) {
      return res.status(403).json({ error: 'Only graduates can access job opportunities' });
    }
    
    const jobsSnapshot = await db.collection('jobs')
      .where('status', '==', 'active')
      .get();
    
    const jobs = jobsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    const matchedJobs = await matchJobsToStudent(studentId, jobs);
    
    res.json(matchedJobs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Apply for job - ONLY their applications
router.post('/:studentId/jobs/apply', authorizeStudentAccess, async (req, res) => {
  try {
    const { studentId } = req.params;
    const { jobId } = req.body;
    
    if (!jobId) {
      return res.status(400).json({ error: 'Job ID is required' });
    }
    
    // Check if student is graduate
    const studentDoc = await db.collection('students').doc(studentId).get();
    if (!studentDoc.exists || !studentDoc.data().isGraduate) {
      return res.status(403).json({ error: 'Only graduates can apply for jobs' });
    }
    
    // Verify job exists and is active
    const jobDoc = await db.collection('jobs').doc(jobId).get();
    if (!jobDoc.exists || jobDoc.data().status !== 'active') {
      return res.status(400).json({ error: 'Invalid or inactive job' });
    }
    
    // Check if already applied to this job
    const existingApplication = await db.collection('job_applications')
      .where('studentId', '==', studentId)
      .where('jobId', '==', jobId)
      .get();
    
    if (!existingApplication.empty) {
      return res.status(400).json({ error: 'You have already applied to this job' });
    }
    
    const jobData = jobDoc.data();
    const jobApplicationData = {
      studentId,
      jobId,
      companyId: jobData.companyId,
      jobTitle: jobData.title,
      appliedAt: new Date(),
      status: 'pending'
    };
    
    await db.collection('job_applications').add(jobApplicationData);
    
    res.json({ message: 'Job application submitted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Select institution when multiple admissions - ONLY their decision
router.post('/:studentId/select-institution', authorizeStudentAccess, async (req, res) => {
  try {
    const { studentId } = req.params;
    const { selectedApplicationId } = req.body;
    
    if (!selectedApplicationId) {
      return res.status(400).json({ error: 'Application ID is required' });
    }
    
    // Get the selected application
    const selectedAppDoc = await db.collection('applications').doc(selectedApplicationId).get();
    if (!selectedAppDoc.exists) {
      return res.status(404).json({ error: 'Application not found' });
    }
    
    const selectedApp = selectedAppDoc.data();
    
    // Verify application belongs to this student and is admitted
    if (selectedApp.studentId !== studentId || selectedApp.status !== 'admitted') {
      return res.status(400).json({ error: 'Invalid application selection' });
    }
    
    // Get all other admitted applications
    const otherAdmissionsSnapshot = await db.collection('applications')
      .where('studentId', '==', studentId)
      .where('status', '==', 'admitted')
      .get();
    
    const batch = db.batch();
    
    // Reject all other admissions (except the selected one)
    otherAdmissionsSnapshot.docs.forEach(doc => {
      if (doc.id !== selectedApplicationId) {
        batch.update(doc.ref, {
          status: 'rejected',
          reason: 'Student selected another institution',
          updatedAt: new Date()
        });
      }
    });
    
    await batch.commit();
    
    // Update waitlist for rejected institutions
    for (const doc of otherAdmissionsSnapshot.docs) {
      if (doc.id !== selectedApplicationId) {
        const application = doc.data();
        
        // Get waitlist for this course
        const waitlistSnapshot = await db.collection('applications')
          .where('courseId', '==', application.courseId)
          .where('status', '==', 'waiting_list')
          .orderBy('appliedAt')
          .limit(1)
          .get();
        
        if (!waitlistSnapshot.empty) {
          const nextStudent = waitlistSnapshot.docs[0];
          await db.collection('applications').doc(nextStudent.id).update({
            status: 'admitted',
            admittedFromWaitlist: true,
            admittedAt: new Date()
          });
        }
      }
    }
    
    res.json({ message: 'Institution selected successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get student profile - ONLY their profile
router.get('/:studentId/profile', authorizeStudentAccess, async (req, res) => {
  try {
    const { studentId } = req.params;
    
    const studentDoc = await db.collection('students').doc(studentId).get();
    
    if (!studentDoc.exists) {
      return res.status(404).json({ error: 'Student profile not found' });
    }
    
    res.json({
      id: studentDoc.id,
      ...studentDoc.data()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update student profile - ONLY their profile
router.put('/:studentId/profile', authorizeStudentAccess, async (req, res) => {
  try {
    const { studentId } = req.params;
    const { fullName, phone, highSchoolGrades, certificates } = req.body;
    
    // Validate required fields
    if (!fullName) {
      return res.status(400).json({ error: 'Full name is required' });
    }
    
    const updateData = {
      fullName,
      phone: phone || '',
      updatedAt: new Date()
    };
    
    // Only update grades if provided and valid
    if (highSchoolGrades) {
      const grades = parseFloat(highSchoolGrades);
      if (grades >= 0 && grades <= 4.0) {
        updateData.highSchoolGrades = grades;
      }
    }
    
    // Only update certificates if provided
    if (certificates && Array.isArray(certificates)) {
      updateData.certificates = certificates;
    }
    
    await db.collection('students').doc(studentId).update(updateData);
    
    // Also update user document
    await db.collection('users').doc(studentId).update({
      fullName,
      phone: phone || '',
      updatedAt: new Date()
    });
    
    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;