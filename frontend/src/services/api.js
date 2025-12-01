import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where,
  orderBy,
  setDoc
} from 'firebase/firestore';
import { db } from '../firebase';

// Generic Firestore service
export const firestoreService = {
  // Create a new document
  create: async (collectionName, data) => {
    try {
      const docRef = await addDoc(collection(db, collectionName), {
        ...data,
        createdAt: new Date().toISOString()
      });
      return docRef.id;
    } catch (error) {
      console.error('Error creating document:', error);
      throw error;
    }
  },

  // Create with specific ID
  createWithId: async (collectionName, id, data) => {
    try {
      await setDoc(doc(db, collectionName, id), {
        ...data,
        id,
        createdAt: new Date().toISOString()
      });
      return id;
    } catch (error) {
      console.error('Error creating document with ID:', error);
      throw error;
    }
  },

  // Get all documents from a collection
  getAll: async (collectionName) => {
    try {
      const querySnapshot = await getDocs(collection(db, collectionName));
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('Error getting documents:', error);
      throw error;
    }
  },

  // Get document by ID
  getById: async (collectionName, id) => {
    try {
      const docRef = doc(db, collectionName, id);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() };
      } else {
        return null;
      }
    } catch (error) {
      console.error('Error getting document:', error);
      throw error;
    }
  },

  // Update document
  update: async (collectionName, id, data) => {
    try {
      const docRef = doc(db, collectionName, id);
      await updateDoc(docRef, {
        ...data,
        updatedAt: new Date().toISOString()
      });
      return id;
    } catch (error) {
      console.error('Error updating document:', error);
      throw error;
    }
  },

  // Delete document
  delete: async (collectionName, id) => {
    try {
      await deleteDoc(doc(db, collectionName, id));
      return id;
    } catch (error) {
      console.error('Error deleting document:', error);
      throw error;
    }
  },

  // Query documents
  query: async (collectionName, conditions) => {
    try {
      let q = collection(db, collectionName);
      
      conditions.forEach(condition => {
        q = query(q, where(condition.field, condition.operator, condition.value));
      });
      
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('Error querying documents:', error);
      throw error;
    }
  }
};

// Auth API
export const authAPI = {
  register: async (userData) => {
    // For demo purposes - in real app, this would call your backend
    return { success: true, userId: 'demo-user-id' };
  },
  login: async (credentials) => {
    // For demo purposes - in real app, this would call your backend
    return { success: true, user: { uid: 'demo-user-id', email: credentials.email } };
  }
};

// Admin API
export const adminAPI = {
  getInstitutions: async () => {
    try {
      const institutions = await firestoreService.getAll('institutions');
      return { data: institutions };
    } catch (error) {
      console.error('Error getting institutions:', error);
      throw error;
    }
  },

  addInstitution: async (data) => {
    try {
      const id = await firestoreService.create('institutions', data);
      return { id, message: 'Institution added successfully' };
    } catch (error) {
      console.error('Error adding institution:', error);
      throw error;
    }
  },

  addFaculty: async (institutionId, data) => {
    try {
      const facultyData = {
        ...data,
        institutionId
      };
      const id = await firestoreService.create('faculties', facultyData);
      return { id, message: 'Faculty added successfully' };
    } catch (error) {
      console.error('Error adding faculty:', error);
      throw error;
    }
  },

  addCourse: async (facultyId, data) => {
    try {
      const courseData = {
        ...data,
        facultyId
      };
      const id = await firestoreService.create('courses', courseData);
      return { id, message: 'Course added successfully' };
    } catch (error) {
      console.error('Error adding course:', error);
      throw error;
    }
  },

  manageCompany: async (companyId, status) => {
    try {
      await firestoreService.update('companies', companyId, { status });
      return { message: `Company ${status} successfully` };
    } catch (error) {
      console.error('Error managing company:', error);
      throw error;
    }
  },

  getReports: async () => {
    try {
      const [students, institutions, companies, applications, jobs] = await Promise.all([
        firestoreService.getAll('students'),
        firestoreService.getAll('institutions'),
        firestoreService.getAll('companies'),
        firestoreService.getAll('applications'),
        firestoreService.getAll('jobs')
      ]);

      const reports = {
        totalStudents: students.length,
        totalInstitutions: institutions.length,
        totalCompanies: companies.length,
        totalApplications: applications.length,
        totalJobs: jobs.length,
        generatedAt: new Date().toISOString()
      };

      return { data: reports };
    } catch (error) {
      console.error('Error getting reports:', error);
      throw error;
    }
  },

  getPendingApprovals: async () => {
    try {
      // Get pending institutes and companies
      const [institutes, companies] = await Promise.all([
        firestoreService.query('users', [
          { field: 'role', operator: '==', value: 'institute' },
          { field: 'status', operator: '==', value: 'pending' }
        ]),
        firestoreService.query('users', [
          { field: 'role', operator: '==', value: 'company' },
          { field: 'status', operator: '==', value: 'pending' }
        ])
      ]);

      return {
        data: {
          pendingInstitutes: institutes,
          pendingCompanies: companies
        }
      };
    } catch (error) {
      console.error('Error getting pending approvals:', error);
      throw error;
    }
  }
};

// Institute API
export const instituteAPI = {
  getDashboard: async (instituteId) => {
    try {
      const [courses, applications, faculties] = await Promise.all([
        firestoreService.query('courses', [
          { field: 'institutionId', operator: '==', value: instituteId }
        ]),
        firestoreService.query('applications', [
          { field: 'institutionId', operator: '==', value: instituteId }
        ]),
        firestoreService.query('faculties', [
          { field: 'institutionId', operator: '==', value: instituteId }
        ])
      ]);

      const dashboardData = {
        totalCourses: courses.length,
        totalApplications: applications.length,
        totalFaculties: faculties.length,
        pendingApplications: applications.filter(app => app.status === 'pending').length
      };

      return { data: dashboardData };
    } catch (error) {
      console.error('Error getting institute dashboard:', error);
      throw error;
    }
  },

  getCourses: async (instituteId) => {
    try {
      const courses = await firestoreService.query('courses', [
        { field: 'institutionId', operator: '==', value: instituteId }
      ]);
      return { data: courses };
    } catch (error) {
      console.error('Error getting courses:', error);
      throw error;
    }
  },

  addCourse: async (instituteId, data) => {
    try {
      const courseData = {
        ...data,
        institutionId: instituteId
      };
      const id = await firestoreService.create('courses', courseData);
      return { id, message: 'Course added successfully' };
    } catch (error) {
      console.error('Error adding course:', error);
      throw error;
    }
  },

  getApplications: async (instituteId) => {
    try {
      const applications = await firestoreService.query('applications', [
        { field: 'institutionId', operator: '==', value: instituteId }
      ]);

      // Get student and course details for each application
      const applicationsWithDetails = await Promise.all(
        applications.map(async (app) => {
          const [student, course] = await Promise.all([
            firestoreService.getById('students', app.studentId),
            firestoreService.getById('courses', app.courseId)
          ]);

          return {
            ...app,
            student: student || null,
            course: course || null
          };
        })
      );

      return { data: applicationsWithDetails };
    } catch (error) {
      console.error('Error getting applications:', error);
      throw error;
    }
  },

  updateApplication: async (applicationId, status) => {
    try {
      await firestoreService.update('applications', applicationId, {
        status,
        updatedAt: new Date().toISOString(),
        reviewedAt: new Date().toISOString()
      });
      return { message: `Application ${status} successfully` };
    } catch (error) {
      console.error('Error updating application:', error);
      throw error;
    }
  },

  publishAdmissions: async (instituteId, courseId) => {
    try {
      // Update all applications for this course to published
      const applications = await firestoreService.query('applications', [
        { field: 'institutionId', operator: '==', value: instituteId },
        { field: 'courseId', operator: '==', value: courseId }
      ]);

      const updatePromises = applications.map(app =>
        firestoreService.update('applications', app.id, {
          resultsPublished: true,
          resultsPublishedAt: new Date().toISOString()
        })
      );

      await Promise.all(updatePromises);
      return { message: 'Admissions published successfully' };
    } catch (error) {
      console.error('Error publishing admissions:', error);
      throw error;
    }
  }
};

// Company API
export const companyAPI = {
  getDashboard: async (companyId) => {
    try {
      const [jobs, applications] = await Promise.all([
        firestoreService.query('jobs', [
          { field: 'companyId', operator: '==', value: companyId }
        ]),
        firestoreService.query('job_applications', [
          { field: 'companyId', operator: '==', value: companyId }
        ])
      ]);

      const dashboardData = {
        totalJobs: jobs.length,
        activeJobs: jobs.filter(job => job.status === 'active').length,
        totalApplications: applications.length,
        pendingApplications: applications.filter(app => app.status === 'pending').length
      };

      return { data: dashboardData };
    } catch (error) {
      console.error('Error getting company dashboard:', error);
      throw error;
    }
  },

  postJob: async (companyId, data) => {
    try {
      const jobData = {
        ...data,
        companyId,
        status: 'active',
        postedAt: new Date().toISOString(),
        applicants: 0
      };
      const id = await firestoreService.create('jobs', jobData);
      return { id, message: 'Job posted successfully' };
    } catch (error) {
      console.error('Error posting job:', error);
      throw error;
    }
  },

  getApplicants: async (jobId) => {
    try {
      const applications = await firestoreService.query('job_applications', [
        { field: 'jobId', operator: '==', value: jobId }
      ]);

      // Get student details and calculate qualification scores
      const applicantsWithDetails = await Promise.all(
        applications.map(async (app) => {
          const student = await firestoreService.getById('students', app.studentId);
          const transcript = await firestoreService.getById('transcripts', app.studentId);
          const job = await firestoreService.getById('jobs', jobId);

          if (!student) return null;

          // Calculate qualification score
          let score = 0;

          // GPA score (40%)
          if (transcript?.gpa && job?.minGPA) {
            const gpaScore = (transcript.gpa / 4.0) * 40;
            score += gpaScore;
          }

          // Certificates score (30%)
          if (student.certificates && job?.requiredCertificates) {
            const matchingCerts = student.certificates.filter(cert => 
              job.requiredCertificates.includes(cert)
            );
            const certScore = (matchingCerts.length / job.requiredCertificates.length) * 30;
            score += certScore;
          }

          // Experience score (30%)
          if (student.workExperience && job?.minExperience) {
            const expScore = Math.min((student.workExperience / job.minExperience) * 30, 30);
            score += expScore;
          }

          return {
            applicationId: app.id,
            student: {
              id: student.id,
              ...student,
              transcript: transcript || {}
            },
            qualificationScore: Math.round(score),
            appliedAt: app.appliedAt,
            status: app.status
          };
        })
      );

      // Filter out null and sort by qualification score
      const filteredApplicants = applicantsWithDetails
        .filter(applicant => applicant !== null)
        .sort((a, b) => b.qualificationScore - a.qualificationScore);

      return { data: filteredApplicants };
    } catch (error) {
      console.error('Error getting applicants:', error);
      throw error;
    }
  },

  updateApplication: async (applicationId, status) => {
    try {
      await firestoreService.update('job_applications', applicationId, {
        status,
        updatedAt: new Date().toISOString()
      });
      return { message: `Application ${status} successfully` };
    } catch (error) {
      console.error('Error updating application:', error);
      throw error;
    }
  },

  getJobs: async (companyId) => {
    try {
      const jobs = await firestoreService.query('jobs', [
        { field: 'companyId', operator: '==', value: companyId }
      ]);
      return { data: jobs };
    } catch (error) {
      console.error('Error getting jobs:', error);
      throw error;
    }
  },

  updateProfile: async (companyId, data) => {
    try {
      await firestoreService.update('companies', companyId, {
        ...data,
        updatedAt: new Date().toISOString()
      });
      return { message: 'Profile updated successfully' };
    } catch (error) {
      console.error('Error updating company profile:', error);
      throw error;
    }
  }
};

// Student API
export const studentAPI = {
  getDashboard: async (studentId) => {
    try {
      const [applications, jobs, student] = await Promise.all([
        firestoreService.query('applications', [
          { field: 'studentId', operator: '==', value: studentId }
        ]),
        firestoreService.getAll('jobs'),
        firestoreService.getById('students', studentId)
      ]);

      // For demo - calculate eligible jobs
      const eligibleJobs = jobs.filter(job => {
        if (!student) return false;
        if (job.minGPA && student.highSchoolGrades < job.minGPA) return false;
        if (job.minExperience && (student.workExperience || 0) < job.minExperience) return false;
        return true;
      });

      const dashboardData = {
        totalApplications: applications.length,
        pendingApplications: applications.filter(app => app.status === 'pending').length,
        admittedApplications: applications.filter(app => app.status === 'admitted').length,
        eligibleJobs: eligibleJobs.length,
        studentProfile: student || {}
      };

      return { data: dashboardData };
    } catch (error) {
      console.error('Error getting student dashboard:', error);
      throw error;
    }
  },

  getCourses: async (studentId) => {
    try {
      const courses = await firestoreService.getAll('courses');
      const student = await firestoreService.getById('students', studentId);

      // Filter eligible courses based on student grades
      const eligibleCourses = courses.filter(course => {
        if (!student) return false;
        return student.highSchoolGrades >= course.minimumGrade;
      });

      return { data: eligibleCourses };
    } catch (error) {
      console.error('Error getting courses:', error);
      throw error;
    }
  },

  applyCourse: async (studentId, data) => {
    try {
      const { courseId, institutionId } = data;

      // Check application limit (max 2 per institution)
      const existingApplications = await firestoreService.query('applications', [
        { field: 'studentId', operator: '==', value: studentId },
        { field: 'institutionId', operator: '==', value: institutionId }
      ]);

      if (existingApplications.length >= 2) {
        throw new Error('You can only apply to maximum 2 courses per institution');
      }

      // Create application
      const applicationData = {
        studentId,
        courseId,
        institutionId,
        status: 'pending',
        appliedAt: new Date().toISOString(),
        resultsPublished: false
      };

      const id = await firestoreService.create('applications', applicationData);
      return { id, message: 'Application submitted successfully' };
    } catch (error) {
      console.error('Error applying for course:', error);
      throw error;
    }
  },

  getApplications: async (studentId) => {
    try {
      const applications = await firestoreService.query('applications', [
        { field: 'studentId', operator: '==', value: studentId }
      ]);

      // Get course and institution details
      const applicationsWithDetails = await Promise.all(
        applications.map(async (app) => {
          const [course, institution] = await Promise.all([
            firestoreService.getById('courses', app.courseId),
            firestoreService.getById('institutions', app.institutionId)
          ]);

          return {
            ...app,
            course: course || null,
            institution: institution || null
          };
        })
      );

      return { data: applicationsWithDetails };
    } catch (error) {
      console.error('Error getting applications:', error);
      throw error;
    }
  },

  uploadTranscript: async (studentId, data) => {
    try {
      await firestoreService.createWithId('transcripts', studentId, data);
      
      // Update student status to graduate
      await firestoreService.update('students', studentId, {
        isGraduate: true,
        graduationYear: data.graduationYear,
        degree: data.degree
      });

      return { message: 'Transcript uploaded successfully' };
    } catch (error) {
      console.error('Error uploading transcript:', error);
      throw error;
    }
  },

  getJobs: async (studentId) => {
    try {
      const jobs = await firestoreService.getAll('jobs');
      const student = await firestoreService.getById('students', studentId);
      const transcript = await firestoreService.getById('transcripts', studentId);

      // Filter jobs based on student qualifications
      const matchedJobs = jobs.filter(job => {
        if (!student || !student.isGraduate) return false;
        
        // Check GPA requirement
        if (job.minGPA && transcript?.gpa < job.minGPA) return false;
        
        // Check experience requirement
        if (job.minExperience && (student.workExperience || 0) < job.minExperience) return false;
        
        // Check certificate requirements
        if (job.requiredCertificates && job.requiredCertificates.length > 0) {
          const studentCerts = student.certificates || [];
          const hasRequiredCerts = job.requiredCertificates.every(cert => 
            studentCerts.includes(cert)
          );
          if (!hasRequiredCerts) return false;
        }
        
        return true;
      });

      return { data: matchedJobs };
    } catch (error) {
      console.error('Error getting jobs:', error);
      throw error;
    }
  },

  applyJob: async (studentId, jobId) => {
    try {
      const applicationData = {
        studentId,
        jobId,
        appliedAt: new Date().toISOString(),
        status: 'pending'
      };

      const id = await firestoreService.create('job_applications', applicationData);
      return { id, message: 'Job application submitted successfully' };
    } catch (error) {
      console.error('Error applying for job:', error);
      throw error;
    }
  },

  selectInstitution: async (studentId, applicationId) => {
    try {
      // Get the selected application
      const selectedApp = await firestoreService.getById('applications', applicationId);
      
      if (!selectedApp || selectedApp.studentId !== studentId || selectedApp.status !== 'admitted') {
        throw new Error('Invalid application selection');
      }

      // Get all other admitted applications
      const otherAdmissions = await firestoreService.query('applications', [
        { field: 'studentId', operator: '==', value: studentId },
        { field: 'status', operator: '==', value: 'admitted' },
        { field: 'id', operator: '!=', value: applicationId }
      ]);

      // Reject all other admissions
      const rejectPromises = otherAdmissions.map(app =>
        firestoreService.update('applications', app.id, {
          status: 'rejected',
          reason: 'Student selected another institution'
        })
      );

      await Promise.all(rejectPromises);
      return { message: 'Institution selected successfully' };
    } catch (error) {
      console.error('Error selecting institution:', error);
      throw error;
    }
  }
};

export default firestoreService;