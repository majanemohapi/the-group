import React, { useState, useEffect } from 'react';
import { studentAPI } from '../../services/api';
import Loading from '../../components/ui/Loading';
import { db } from '../../firebase';
import { 
  collection, 
  getDocs, 
  query, 
  where, 
  addDoc, 
  serverTimestamp
} from 'firebase/firestore';

const ApplyCourses = ({ studentId, studentGrades, onApplicationSubmit }) => {
  const [courses, setCourses] = useState([]);
  const [filteredCourses, setFilteredCourses] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(null);
  const [filter, setFilter] = useState({
    institution: 'all',
    minimumGrade: 'all'
  });

  useEffect(() => {
    loadData();
  }, [studentId]);

  useEffect(() => {
    filterCourses();
  }, [courses, filter, applications, studentGrades]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Load approved institutions from Firestore
      const institutionsQuery = query(
        collection(db, 'institutes'),
        where('status', '==', 'approved')
      );
      const institutionsSnapshot = await getDocs(institutionsQuery);
      const institutionsData = institutionsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setInstitutions(institutionsData);

      // Load active courses from Firestore
      const coursesQuery = query(
        collection(db, 'courses'),
        where('status', '==', 'active')
      );
      const coursesSnapshot = await getDocs(coursesQuery);
      const coursesData = coursesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setCourses(coursesData);

      // Load student's existing applications
      if (studentId) {
        const applicationsQuery = query(
          collection(db, 'applications'),
          where('studentId', '==', studentId)
        );
        const applicationsSnapshot = await getDocs(applicationsQuery);
        const applicationsData = applicationsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        
        // Sort locally by date
        applicationsData.sort((a, b) => {
          const dateA = a.applicationDate?.toDate?.() || new Date(0);
          const dateB = b.applicationDate?.toDate?.() || new Date(0);
          return dateB - dateA;
        });
        
        setApplications(applicationsData);
      }

    } catch (error) {
      console.error('Error loading data:', error);
      alert('Failed to load courses and institutions');
    } finally {
      setLoading(false);
    }
  };

  const filterCourses = () => {
    let filtered = courses.filter(course => {
      // Filter out courses where student doesn't meet minimum grade
      if (studentGrades < course.minimumGrade) {
        return false;
      }

      // Apply institution filter
      if (filter.institution !== 'all') {
        const courseInstitutionId = course.institutionId || course.institutionID || course.institution;
        if (courseInstitutionId !== filter.institution) {
          return false;
        }
      }

      // Filter out courses where student has already applied
      const hasApplied = applications.some(app => 
        app.courseId === course.id && app.studentId === studentId
      );
      if (hasApplied) {
        return false;
      }

      // Filter out courses that are past deadline
      if (course.applicationDeadline) {
        const deadline = course.applicationDeadline.toDate ? 
          course.applicationDeadline.toDate() : 
          new Date(course.applicationDeadline);
        if (deadline < new Date()) {
          return false;
        }
      }

      return true;
    });

    setFilteredCourses(filtered);
  };

  const checkApplicationLimit = (institutionId) => {
    const institutionApplications = applications.filter(app => 
      app.institutionId === institutionId && 
      app.studentId === studentId && 
      ['pending', 'under_review', 'admitted'].includes(app.status)
    );
    return institutionApplications.length < 2; // Max 2 per institution
  };

  const getInstitutionForCourse = (course) => {
    const courseInstitutionId = course.institutionId || course.institutionID || course.institution;
    return institutions.find(inst => inst.id === courseInstitutionId);
  };

  const handleApply = async (course) => {
    if (!studentId) {
      alert('Please log in to apply for courses');
      return;
    }

    const institution = getInstitutionForCourse(course);
    const institutionId = course.institutionId || course.institutionID || course.institution;

    if (!institutionId) {
      alert('Error: Course institution information is missing');
      return;
    }

    if (!checkApplicationLimit(institutionId)) {
      const institutionName = institution?.institutionName || institution?.fullName || 'this institution';
      alert(`You can only apply to maximum 2 courses per institution. You have already applied to 2 courses at ${institutionName}.`);
      return;
    }

    setApplying(course.id);

    try {
      // Get institution name with fallback
      const institutionName = institution?.institutionName || institution?.fullName || course.institutionName || 'Unknown Institution';
      
      // Create application in Firestore with all required fields
      const applicationData = {
        studentId: studentId,
        courseId: course.id,
        institutionId: institutionId,
        courseName: course.name || 'Unknown Course',
        institutionName: institutionName,
        studentGrades: studentGrades || 0,
        applicationDate: serverTimestamp(),
        status: 'pending',
        lastUpdated: serverTimestamp()
      };

      // Validate all required fields
      const requiredFields = ['studentId', 'courseId', 'institutionId', 'courseName', 'institutionName', 'studentGrades'];
      const missingFields = requiredFields.filter(field => !applicationData[field] && applicationData[field] !== 0);
      
      if (missingFields.length > 0) {
        throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
      }

      const docRef = await addDoc(collection(db, 'applications'), applicationData);
      
      // Add to local applications
      const newApplication = {
        id: docRef.id,
        ...applicationData
      };
      
      setApplications(prev => [...prev, newApplication]);
      alert(`Application submitted successfully for ${course.name} at ${institutionName}`);
      
      // Notify parent component
      onApplicationSubmit && onApplicationSubmit();
    } catch (error) {
      console.error('Error submitting application:', error);
      alert(`Failed to submit application: ${error.message}`);
    } finally {
      setApplying(null);
    }
  };

  const getApplicationStatus = (course) => {
    const application = applications.find(app => 
      app.courseId === course.id && app.studentId === studentId
    );
    return application ? application.status : null;
  };

  const getEligibilityStatus = (course) => {
    if (studentGrades < course.minimumGrade) {
      return {
        eligible: false,
        reason: `Minimum grade requirement not met (${course.minimumGrade}/4.0 required)`
      };
    }

    // Check if course is past deadline
    if (course.applicationDeadline) {
      const deadline = course.applicationDeadline.toDate ? 
        course.applicationDeadline.toDate() : 
        new Date(course.applicationDeadline);
      if (deadline < new Date()) {
        return {
          eligible: false,
          reason: 'Application deadline has passed'
        };
      }
    }

    const application = applications.find(app => 
      app.courseId === course.id && app.studentId === studentId
    );
    
    if (application) {
      return {
        eligible: false,
        reason: `Already applied - Status: ${application.status}`
      };
    }

    const institutionId = course.institutionId || course.institutionID || course.institution;
    if (!checkApplicationLimit(institutionId)) {
      const institution = getInstitutionForCourse(course);
      const institutionName = institution?.institutionName || institution?.fullName || 'this institution';
      return {
        eligible: false,
        reason: `Application limit reached for ${institutionName} (max 2 courses)`
      };
    }

    return { eligible: true };
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'No deadline';
    if (timestamp.toDate) {
      return timestamp.toDate().toLocaleDateString();
    }
    return new Date(timestamp).toLocaleDateString();
  };

  if (loading) {
    return <Loading text="Loading available courses..." />;
  }

  return (
    <div>
      <h2 style={styles.title}>Apply for Courses</h2>
      
      {/* Student Info */}
      <div style={styles.studentInfo}>
        <p>
          <strong>Your High School GPA:</strong> {studentGrades}/4.0
        </p>
        <p style={styles.infoNote}>
          Only courses where you meet the minimum grade requirements are shown. 
          You can apply to maximum 2 courses per institution.
        </p>
      </div>

      {/* Filters */}
      <div style={styles.filters}>
        <div style={styles.filterGroup}>
          <label style={styles.filterLabel}>Filter by Institution:</label>
          <select
            value={filter.institution}
            onChange={(e) => setFilter(prev => ({ ...prev, institution: e.target.value }))}
            style={styles.filterSelect}
          >
            <option value="all">All Institutions</option>
            {institutions.map(inst => (
              <option key={inst.id} value={inst.id}>
                {inst.institutionName || inst.fullName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Courses List */}
      <div style={styles.coursesSection}>
        <h3 style={styles.sectionTitle}>
          Available Courses ({filteredCourses.length})
          {filteredCourses.length === 0 && ' - No eligible courses found'}
        </h3>

        <div style={styles.coursesGrid}>
          {filteredCourses.map(course => {
            const eligibility = getEligibilityStatus(course);
            const applicationStatus = getApplicationStatus(course);
            const institution = getInstitutionForCourse(course);
            
            return (
              <div key={course.id} style={styles.courseCard}>
                <div style={styles.courseHeader}>
                  <h4 style={styles.courseName}>{course.name}</h4>
                  <span style={styles.institution}>
                    {institution ? (institution.institutionName || institution.fullName) : 'Institution not found'}
                  </span>
                </div>

                <p style={styles.courseDescription}>{course.description}</p>

                <div style={styles.courseDetails}>
                  <div style={styles.detailItem}>
                    <strong>Duration:</strong> {course.duration}
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Minimum Grade:</strong> {course.minimumGrade}/4.0
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Annual Fees:</strong> LSL {course.fees?.toLocaleString()}
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Available Spots:</strong> {course.availableSpots || 'Not specified'}
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Deadline:</strong> {formatDate(course.applicationDeadline)}
                  </div>
                </div>

                <div style={styles.eligibilityStatus}>
                  {eligibility.eligible ? (
                    <div style={styles.eligible}>
                      ✅ You meet the requirements for this course
                    </div>
                  ) : (
                    <div style={styles.notEligible}>
                      ❌ {eligibility.reason}
                    </div>
                  )}
                </div>

                {eligibility.eligible && (
                  <button
                    style={styles.applyButton}
                    onClick={() => handleApply(course)}
                    disabled={applying === course.id}
                  >
                    {applying === course.id ? (
                      <Loading size="small" text="Applying..." />
                    ) : (
                      'Apply Now'
                    )}
                  </button>
                )}

                {applicationStatus && (
                  <div style={{
                    ...styles.applicationStatus,
                    ...(applicationStatus === 'admitted' ? styles.admitted : 
                        applicationStatus === 'rejected' ? styles.rejected : 
                        styles.pending)
                  }}>
                    Application Status: <strong>{applicationStatus.toUpperCase()}</strong>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Ineligible Courses (Hidden by default, can be toggled) */}
        {courses.length > filteredCourses.length && (
          <div style={styles.ineligibleSection}>
            <details style={styles.details}>
              <summary style={styles.summary}>
                Show courses you don't qualify for ({courses.length - filteredCourses.length})
              </summary>
              <div style={styles.ineligibleCourses}>
                {courses
                  .filter(course => {
                    const eligibility = getEligibilityStatus(course);
                    return !eligibility.eligible;
                  })
                  .map(course => {
                    const institution = getInstitutionForCourse(course);
                    return (
                      <div key={course.id} style={styles.ineligibleCard}>
                        <h4 style={styles.courseName}>
                          {course.name} - {institution ? (institution.institutionName || institution.fullName) : 'Unknown Institution'}
                        </h4>
                        <p style={styles.ineligibleReason}>
                          {studentGrades < course.minimumGrade 
                            ? `❌ Minimum grade requirement: ${course.minimumGrade}/4.0 (Your GPA: ${studentGrades}/4.0)`
                            : `❌ ${getEligibilityStatus(course).reason}`
                          }
                        </p>
                      </div>
                    );
                  })}
              </div>
            </details>
          </div>
        )}
      </div>

      {/* Application Limits Info */}
      <div style={styles.infoBox}>
        <h4 style={styles.infoTitle}>Application Rules</h4>
        <ul style={styles.infoList}>
          <li>📚 You can apply to maximum <strong>2 courses per institution</strong></li>
          <li>✅ Only courses where you meet the minimum grade requirements are available</li>
          <li>⏰ Application deadlines are strictly enforced</li>
          <li>📋 You can track your application status in "My Applications"</li>
        </ul>
      </div>
    </div>
  );
};

// Styles object
const styles = {
  title: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    marginBottom: '1rem',
    color: '#1f2937',
  },
  studentInfo: {
    backgroundColor: '#f0f9ff',
    padding: '1rem',
    borderRadius: '6px',
    border: '1px solid #e0f2fe',
    marginBottom: '1.5rem',
  },
  infoNote: {
    color: '#0369a1',
    fontSize: '0.875rem',
    margin: '0.5rem 0 0 0',
  },
  filters: {
    display: 'flex',
    gap: '2rem',
    marginBottom: '2rem',
    padding: '1rem',
    backgroundColor: '#f8fafc',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
  },
  filterGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  filterLabel: {
    fontWeight: '500',
    color: '#374151',
    fontSize: '0.875rem',
  },
  filterSelect: {
    padding: '0.5rem',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '0.875rem',
    minWidth: '200px',
  },
  coursesSection: {
    marginBottom: '2rem',
  },
  sectionTitle: {
    fontSize: '1.25rem',
    fontWeight: '600',
    marginBottom: '1.5rem',
    color: '#1f2937',
  },
  coursesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(400px, 1fr))',
    gap: '1.5rem',
    marginBottom: '2rem',
  },
  courseCard: {
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '1.5rem',
    backgroundColor: 'white',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
  },
  courseHeader: {
    marginBottom: '1rem',
  },
  courseName: {
    fontSize: '1.125rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  institution: {
    color: '#667eea',
    fontWeight: '500',
    fontSize: '0.875rem',
  },
  courseDescription: {
    color: '#6b7280',
    marginBottom: '1rem',
    lineHeight: '1.5',
  },
  courseDetails: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '0.5rem',
    marginBottom: '1rem',
    padding: '1rem',
    backgroundColor: '#f8fafc',
    borderRadius: '6px',
  },
  detailItem: {
    color: '#4b5563',
    fontSize: '0.875rem',
  },
  eligibilityStatus: {
    marginBottom: '1rem',
  },
  eligible: {
    color: '#059669',
    backgroundColor: '#d1fae5',
    padding: '0.5rem',
    borderRadius: '4px',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  notEligible: {
    color: '#dc2626',
    backgroundColor: '#fef2f2',
    padding: '0.5rem',
    borderRadius: '4px',
    fontSize: '0.875rem',
  },
  applyButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '0.75rem 1.5rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    width: '100%',
    transition: 'background-color 0.2s',
  },
  applyButtonHover: {
    backgroundColor: '#5a6fd8',
  },
  applicationStatus: {
    marginTop: '1rem',
    padding: '0.75rem',
    borderRadius: '6px',
    textAlign: 'center',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  pending: {
    backgroundColor: '#fef3c7',
    color: '#92400e',
  },
  admitted: {
    backgroundColor: '#d1fae5',
    color: '#059669',
  },
  rejected: {
    backgroundColor: '#fef2f2',
    color: '#dc2626',
  },
  ineligibleSection: {
    marginTop: '2rem',
  },
  details: {
    border: '1px solid #e5e7eb',
    borderRadius: '6px',
    padding: '0.5rem',
  },
  summary: {
    cursor: 'pointer',
    fontWeight: '500',
    color: '#6b7280',
    padding: '0.5rem',
  },
  ineligibleCourses: {
    marginTop: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  ineligibleCard: {
    padding: '1rem',
    backgroundColor: '#f9fafb',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
  },
  ineligibleReason: {
    color: '#ef4444',
    margin: '0.5rem 0 0 0',
    fontSize: '0.875rem',
  },
  infoBox: {
    backgroundColor: '#f0f9ff',
    padding: '1.5rem',
    borderRadius: '8px',
    border: '1px solid #e0f2fe',
  },
  infoTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#0369a1',
  },
  infoList: {
    color: '#0c4a6e',
    lineHeight: '1.6',
    paddingLeft: '1.5rem',
  },
};

export default ApplyCourses;