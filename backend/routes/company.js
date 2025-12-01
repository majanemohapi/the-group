const express = require('express');
const router = express.Router();
const { db } = require('../utils/firebase-admin');

// Authentication middleware for company routes
const authenticateCompany = async (req, res, next) => {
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
    
    // Check if user is a company and approved
    if (userData.role !== 'company') {
      return res.status(403).json({ error: 'Company access required' });
    }

    if (userData.status !== 'approved') {
      return res.status(403).json({ error: 'Company account not approved' });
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

// Authorization middleware - ensure company accesses only their data
const authorizeCompanyAccess = (req, res, next) => {
  const requestedCompanyId = req.params.companyId;
  
  if (requestedCompanyId !== req.user.uid) {
    return res.status(403).json({ error: 'Access denied to other company data' });
  }
  next();
};

// Apply authentication to all company routes
router.use(authenticateCompany);

// Get company dashboard - ONLY their own data
router.get('/dashboard/:companyId', authorizeCompanyAccess, async (req, res) => {
  try {
    const { companyId } = req.params;
    
    const [jobsSnapshot, applicationsSnapshot] = await Promise.all([
      db.collection('jobs').where('companyId', '==', companyId).get(),
      db.collection('job_applications')
        .where('companyId', '==', companyId)
        .get()
    ]);
    
    const dashboardData = {
      totalJobs: jobsSnapshot.size,
      activeJobs: jobsSnapshot.docs.filter(doc => doc.data().status === 'active').length,
      totalApplications: applicationsSnapshot.size,
      pendingApplications: applicationsSnapshot.docs.filter(doc => 
        doc.data().status === 'pending'
      ).length
    };
    
    res.json(dashboardData);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Post new job - ONLY for their company
router.post('/:companyId/jobs', authorizeCompanyAccess, async (req, res) => {
  try {
    const { companyId } = req.params;
    const { 
      title, 
      description, 
      requirements, 
      minGPA, 
      requiredCertificates, 
      minExperience,
      salary,
      location 
    } = req.body;
    
    // Validate required fields
    if (!title || !description) {
      return res.status(400).json({ error: 'Title and description are required' });
    }
    
    const jobData = {
      companyId,
      title,
      description,
      requirements: requirements || [],
      minGPA: minGPA ? parseFloat(minGPA) : null,
      requiredCertificates: requiredCertificates || [],
      minExperience: minExperience ? parseInt(minExperience) : 0,
      salary: salary ? parseFloat(salary) : null,
      location,
      status: 'active',
      postedAt: new Date(),
      applicants: 0,
      createdBy: req.user.uid
    };
    
    const jobRef = await db.collection('jobs').add(jobData);
    
    res.json({
      id: jobRef.id,
      message: 'Job posted successfully'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get qualified applicants for job - ONLY their jobs
router.get('/jobs/:jobId/applicants', async (req, res) => {
  try {
    const { jobId } = req.params;
    
    // Verify job belongs to this company
    const jobDoc = await db.collection('jobs').doc(jobId).get();
    if (!jobDoc.exists) {
      return res.status(404).json({ error: 'Job not found' });
    }
    
    const job = jobDoc.data();
    if (job.companyId !== req.user.uid) {
      return res.status(403).json({ error: 'Access denied to other company jobs' });
    }
    
    // Get all applications for this job
    const applicationsSnapshot = await db.collection('job_applications')
      .where('jobId', '==', jobId)
      .get();
    
    const qualifiedApplicants = await Promise.all(
      applicationsSnapshot.docs.map(async (doc) => {
        const application = doc.data();
        const studentDoc = await db.collection('students').doc(application.studentId).get();
        const transcriptDoc = await db.collection('transcripts').doc(application.studentId).get();
        
        if (!studentDoc.exists) return null;
        
        const student = studentDoc.data();
        const transcript = transcriptDoc.exists ? transcriptDoc.data() : {};
        
        // Calculate qualification score
        let score = 0;
        
        // GPA score (40%)
        if (transcript.gpa && job.minGPA) {
          const gpaScore = (transcript.gpa / 4.0) * 40;
          score += gpaScore;
        }
        
        // Certificates score (30%)
        if (student.certificates && job.requiredCertificates) {
          const matchingCerts = student.certificates.filter(cert => 
            job.requiredCertificates.includes(cert)
          );
          const certScore = (matchingCerts.length / job.requiredCertificates.length) * 30;
          score += certScore;
        }
        
        // Experience score (30%)
        if (student.workExperience && job.minExperience) {
          const expScore = Math.min((student.workExperience / job.minExperience) * 30, 30);
          score += expScore;
        }
        
        return {
          applicationId: doc.id,
          student: {
            id: studentDoc.id,
            ...student,
            transcript: transcript
          },
          qualificationScore: Math.round(score),
          appliedAt: application.appliedAt,
          status: application.status
        };
      })
    );
    
    // Filter out null and sort by qualification score
    const filteredApplicants = qualifiedApplicants
      .filter(applicant => applicant !== null)
      .sort((a, b) => b.qualificationScore - a.qualificationScore);
    
    res.json(filteredApplicants);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update applicant status - ONLY their applications
router.patch('/applications/:applicationId', async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { status } = req.body;
    
    if (!['pending', 'reviewed', 'accepted', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    // Verify application belongs to this company
    const applicationDoc = await db.collection('job_applications').doc(applicationId).get();
    if (!applicationDoc.exists) {
      return res.status(404).json({ error: 'Application not found' });
    }
    
    const application = applicationDoc.data();
    if (application.companyId !== req.user.uid) {
      return res.status(403).json({ error: 'Access denied to other company applications' });
    }
    
    await db.collection('job_applications').doc(applicationId).update({
      status,
      updatedAt: new Date(),
      reviewedBy: req.user.uid
    });
    
    res.json({ message: `Application ${status} successfully` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get company jobs - ONLY their jobs
router.get('/:companyId/jobs', authorizeCompanyAccess, async (req, res) => {
  try {
    const { companyId } = req.params;
    
    const jobsSnapshot = await db.collection('jobs')
      .where('companyId', '==', companyId)
      .get();
    
    const jobs = jobsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update company profile - ONLY their profile
router.put('/:companyId/profile', authorizeCompanyAccess, async (req, res) => {
  try {
    const { companyId } = req.params;
    const { name, description, website, phone, address, industry } = req.body;
    
    // Validate required fields
    if (!name) {
      return res.status(400).json({ error: 'Company name is required' });
    }
    
    await db.collection('companies').doc(companyId).update({
      name,
      description,
      website,
      phone,
      address,
      industry,
      updatedAt: new Date()
    });
    
    // Also update user document if needed
    await db.collection('users').doc(companyId).update({
      fullName: name,
      updatedAt: new Date()
    });
    
    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;