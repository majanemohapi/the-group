const { db } = require('./firebase-admin');

// Filter eligible courses based on student grades
const filterEligibleCourses = async (studentId, courses) => {
  try {
    const studentDoc = await db.collection('students').doc(studentId).get();
    if (!studentDoc.exists) return [];
    
    const student = studentDoc.data();
    const eligibleCourses = courses.filter(course => {
      return student.highSchoolGrades >= course.minimumGrade;
    });
    
    return eligibleCourses;
  } catch (error) {
    console.error('Error filtering courses:', error);
    return [];
  }
};

// Match jobs to student based on qualifications
const matchJobsToStudent = async (studentId, jobs) => {
  try {
    const studentDoc = await db.collection('students').doc(studentId).get();
    const transcriptDoc = await db.collection('transcripts').doc(studentId).get();
    
    if (!studentDoc.exists) return [];
    
    const student = studentDoc.data();
    const transcript = transcriptDoc.exists ? transcriptDoc.data() : {};
    
    const matchedJobs = jobs.filter(job => {
      // Check GPA requirement
      if (job.minGPA && transcript.gpa < job.minGPA) return false;
      
      // Check required certificates
      if (job.requiredCertificates && job.requiredCertificates.length > 0) {
        const studentCerts = student.certificates || [];
        const hasRequiredCerts = job.requiredCertificates.every(cert => 
          studentCerts.includes(cert)
        );
        if (!hasRequiredCerts) return false;
      }
      
      // Check work experience
      if (job.minExperience && student.workExperience < job.minExperience) return false;
      
      return true;
    });
    
    return matchedJobs;
  } catch (error) {
    console.error('Error matching jobs:', error);
    return [];
  }
};

// Check if student can apply to more courses in an institution
const checkApplicationLimit = async (studentId, institutionId) => {
  try {
    const applicationsSnapshot = await db.collection('applications')
      .where('studentId', '==', studentId)
      .where('institutionId', '==', institutionId)
      .get();
    
    return applicationsSnapshot.size < 2; // Max 2 per institution
  } catch (error) {
    console.error('Error checking application limit:', error);
    return false;
  }
};

module.exports = {
  filterEligibleCourses,
  matchJobsToStudent,
  checkApplicationLimit
};