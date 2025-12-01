import React, { useState, useEffect } from 'react';
import { auth, db } from '../../firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  updateDoc, 
  doc,
  getDoc,
  writeBatch
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';

const PublishAdmissions = ({ instituteId }) => {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [admissionResults, setAdmissionResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadCourses(currentUser.uid);
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (selectedCourse && user) {
      loadAdmissionResults(selectedCourse, user.uid);
    }
  }, [selectedCourse, user]);

  const loadCourses = async (currentInstituteId) => {
    try {
      setLoading(true);
      
      // Load courses for this institute
      const coursesQuery = query(
        collection(db, 'courses'),
        where('institutionId', '==', currentInstituteId)
      );
      
      const coursesSnapshot = await getDocs(coursesQuery);
      const coursesData = coursesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setCourses(coursesData);
      
      if (coursesData.length > 0) {
        setSelectedCourse(coursesData[0].id);
      }
    } catch (error) {
      console.error('Error loading courses:', error);
      alert('Failed to load courses');
    } finally {
      setLoading(false);
    }
  };

  const loadAdmissionResults = async (courseId, instituteId) => {
    try {
      // Load applications for this specific course
      const applicationsQuery = query(
        collection(db, 'applications'),
        where('courseId', '==', courseId),
        where('institutionId', '==', instituteId)
      );
      
      const applicationsSnapshot = await getDocs(applicationsQuery);
      
      // Fetch detailed information for each application
      const resultsData = await Promise.all(
        applicationsSnapshot.docs.map(async (docSnapshot) => {
          const application = docSnapshot.data();
          
          // Get student details
          let studentData = null;
          try {
            const studentDoc = await getDoc(doc(db, 'students', application.studentId));
            if (studentDoc.exists()) {
              studentData = studentDoc.data();
            }
          } catch (error) {
            console.error('Error fetching student:', error);
          }
          
          return {
            id: docSnapshot.id,
            ...application,
            student: studentData
          };
        })
      );

      // Sort by status and then by applied date
      resultsData.sort((a, b) => {
        const statusOrder = { 'admitted': 1, 'waiting_list': 2, 'rejected': 3, 'pending': 4 };
        const statusA = statusOrder[a.status] || 5;
        const statusB = statusOrder[b.status] || 5;
        
        if (statusA !== statusB) return statusA - statusB;
        return new Date(b.appliedAt) - new Date(a.appliedAt);
      });

      setAdmissionResults(resultsData);
    } catch (error) {
      console.error('Error loading admission results:', error);
      alert('Failed to load admission results');
    }
  };

  const handlePublishAdmissions = async () => {
    if (!selectedCourse || !user) {
      alert('Please select a course and ensure you are logged in');
      return;
    }

    const selectedCourseData = courses.find(course => course.id === selectedCourse);
    if (!selectedCourseData) {
      alert('Course not found');
      return;
    }

    // Check if there are any pending applications
    const pendingApplications = admissionResults.filter(app => app.status === 'pending');
    if (pendingApplications.length > 0) {
      alert(`You have ${pendingApplications.length} pending application(s). Please review all applications before publishing.`);
      return;
    }

    setPublishing(true);
    
    try {
      const batch = writeBatch(db);
      const notificationsBatch = writeBatch(db);
      const currentTime = new Date();

      // Update all applications for this course to mark them as published
      const applicationsQuery = query(
        collection(db, 'applications'),
        where('courseId', '==', selectedCourse),
        where('institutionId', '==', user.uid)
      );
      
      const applicationsSnapshot = await getDocs(applicationsQuery);
      
      // Create notifications for each student
      applicationsSnapshot.docs.forEach(docSnapshot => {
        const application = docSnapshot.data();
        
        // Update application with published status
        batch.update(doc(db, 'applications', docSnapshot.id), {
          resultsPublished: true,
          resultsPublishedAt: currentTime,
          publishedBy: user.uid
        });

        // Create notification for student
        const notificationRef = doc(collection(db, 'notifications'));
        const notificationData = {
          studentId: application.studentId,
          type: 'admission_results',
          title: `Admission Results for ${selectedCourseData.name}`,
          message: `Your admission decision for ${selectedCourseData.name} is now available.`,
          applicationId: docSnapshot.id,
          courseId: selectedCourse,
          institutionId: user.uid,
          status: application.status,
          createdAt: currentTime,
          isRead: false,
          actionUrl: `/student/applications`
        };
        
        notificationsBatch.set(notificationRef, notificationData);
      });

      // Update course with publication info
      batch.update(doc(db, 'courses', selectedCourse), {
        admissionResultsPublished: true,
        resultsPublishedAt: currentTime,
        totalApplications: admissionResults.length,
        admittedCount: admissionResults.filter(app => app.status === 'admitted' || app.status === 'approved').length,
        rejectedCount: admissionResults.filter(app => app.status === 'rejected').length,
        waitingListCount: admissionResults.filter(app => app.status === 'waiting_list').length
      });

      // Commit all batches
      await batch.commit();
      await notificationsBatch.commit();

      alert('Admission results published successfully! All students have been notified.');
      
      // Update local state
      setCourses(prev => prev.map(course =>
        course.id === selectedCourse 
          ? { 
              ...course, 
              admissionResultsPublished: true,
              resultsPublishedAt: currentTime,
              totalApplications: admissionResults.length,
              admittedCount: admissionResults.filter(app => app.status === 'admitted' || app.status === 'approved').length,
              rejectedCount: admissionResults.filter(app => app.status === 'rejected').length,
              waitingListCount: admissionResults.filter(app => app.status === 'waiting_list').length
            }
          : course
      ));
    } catch (error) {
      console.error('Error publishing admission results:', error);
      alert('Failed to publish admission results. Please try again.');
    } finally {
      setPublishing(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'admitted': 
      case 'approved': 
        return '#10b981';
      case 'rejected': return '#ef4444';
      case 'waiting_list': return '#f59e0b';
      case 'pending': return '#6b7280';
      default: return '#6b7280';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'admitted': 
      case 'approved': 
        return 'ADMITTED';
      case 'rejected': return 'REJECTED';
      case 'waiting_list': return 'WAITING LIST';
      case 'pending': return 'PENDING REVIEW';
      default: return status.toUpperCase();
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Not reviewed';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return 'Invalid Date';
    }
  };

  const selectedCourseData = courses.find(course => course.id === selectedCourse);
  const pendingApplications = admissionResults.filter(app => app.status === 'pending');

  if (loading) {
    return <Loading text="Loading admission data..." />;
  }

  if (!user) {
    return (
      <div style={styles.error}>
        <h2>Please log in to publish admission results</h2>
      </div>
    );
  }

  return (
    <div>
      <h2 style={styles.title}>Publish Admission Results</h2>
      <p style={styles.subtitle}>
        Review and publish admission decisions for your courses. Once published, students will be notified of their results.
      </p>

      {/* Course Selection */}
      <div style={styles.courseSelector}>
        <label style={styles.label}>Select Course to Publish Results:</label>
        <select
          value={selectedCourse}
          onChange={(e) => setSelectedCourse(e.target.value)}
          style={styles.select}
        >
          <option value="">Choose a course...</option>
          {courses.map(course => (
            <option key={course.id} value={course.id}>
              {course.name} {course.admissionResultsPublished ? '(Published)' : ''}
            </option>
          ))}
        </select>
      </div>

      {selectedCourse && selectedCourseData && (
        <div>
          {/* Course Summary */}
          <div style={styles.courseSummary}>
            <h3 style={styles.courseTitle}>
              {selectedCourseData.name} - Admission Summary
              {selectedCourseData.admissionResultsPublished && (
                <span style={styles.publishedBadge}>RESULTS PUBLISHED</span>
              )}
            </h3>
            
            <div style={styles.summaryGrid}>
              <div style={styles.summaryItem}>
                <div style={styles.summaryNumber}>{admissionResults.length}</div>
                <div style={styles.summaryLabel}>Total Applications</div>
              </div>
              <div style={styles.summaryItem}>
                <div style={{...styles.summaryNumber, color: '#10b981'}}>
                  {admissionResults.filter(app => app.status === 'admitted' || app.status === 'approved').length}
                </div>
                <div style={styles.summaryLabel}>Admitted</div>
              </div>
              <div style={styles.summaryItem}>
                <div style={{...styles.summaryNumber, color: '#ef4444'}}>
                  {admissionResults.filter(app => app.status === 'rejected').length}
                </div>
                <div style={styles.summaryLabel}>Rejected</div>
              </div>
              <div style={styles.summaryItem}>
                <div style={{...styles.summaryNumber, color: '#f59e0b'}}>
                  {admissionResults.filter(app => app.status === 'waiting_list').length}
                </div>
                <div style={styles.summaryLabel}>Waiting List</div>
              </div>
              <div style={styles.summaryItem}>
                <div style={{...styles.summaryNumber, color: '#6b7280'}}>
                  {pendingApplications.length}
                </div>
                <div style={styles.summaryLabel}>Pending Review</div>
              </div>
            </div>

            {selectedCourseData.admissionResultsPublished && (
              <div style={styles.publishInfo}>
                <p>
                  <strong>Published on:</strong> {formatDate(selectedCourseData.resultsPublishedAt)}
                </p>
                <p style={styles.publishedNote}>
                  Results have been published and students have been notified.
                </p>
              </div>
            )}
          </div>

          {/* Admission Results Preview */}
          <div style={styles.resultsPreview}>
            <h3 style={styles.previewTitle}>Admission Results Preview</h3>
            <p style={styles.previewSubtitle}>
              Review the admission decisions before publishing. Students will see these results.
            </p>

            <div style={styles.resultsList}>
              {admissionResults.length === 0 ? (
                <div style={styles.noResults}>
                  <p>No applications found for this course.</p>
                </div>
              ) : (
                admissionResults.map(result => (
                  <div key={result.id} style={styles.resultCard}>
                    <div style={styles.resultHeader}>
                      <div style={styles.studentInfo}>
                        <h4 style={styles.studentName}>
                          {result.student?.fullName || 'Student Information Not Available'}
                        </h4>
                        <p style={styles.studentContact}>
                          {result.student?.email || 'No email'}
                        </p>
                      </div>
                      <span
                        style={{
                          ...styles.statusBadge,
                          backgroundColor: getStatusColor(result.status)
                        }}
                      >
                        {getStatusText(result.status)}
                      </span>
                    </div>
                    
                    <div style={styles.resultDetails}>
                      <div style={styles.detailItem}>
                        <strong>High School Grades:</strong> {result.student?.highSchoolGrades || 'N/A'}/4.0
                      </div>
                      <div style={styles.detailItem}>
                        <strong>Applied:</strong> {formatDate(result.appliedAt)}
                      </div>
                      <div style={styles.detailItem}>
                        <strong>Decision Date:</strong> {formatDate(result.reviewedAt)}
                      </div>
                      {result.reason && (
                        <div style={styles.detailItem}>
                          <strong>Reason:</strong> {result.reason}
                        </div>
                      )}
                    </div>

                    {result.status === 'pending' && (
                      <div style={styles.pendingAlert}>
                        ⚠️ This application is still pending review
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Publish Action */}
            {!selectedCourseData.admissionResultsPublished && (
              <div style={styles.publishSection}>
                <div style={styles.publishWarning}>
                  <h4 style={styles.warningTitle}>⚠️ Important Notice</h4>
                  <ul style={styles.warningList}>
                    <li>Once published, admission results cannot be modified</li>
                    <li>All students will receive notifications about their status</li>
                    <li>Admitted students have limited time to confirm their acceptance</li>
                    <li>Waitlisted students will be notified if spots become available</li>
                    <li>Ensure all applications have been reviewed before publishing</li>
                  </ul>
                </div>

                <button
                  style={{
                    ...styles.publishButton,
                    ...(pendingApplications.length > 0 && styles.disabledButton)
                  }}
                  onClick={handlePublishAdmissions}
                  disabled={publishing || pendingApplications.length > 0}
                  title={
                    pendingApplications.length > 0 
                      ? 'Cannot publish with pending applications' 
                      : ''
                  }
                >
                  {publishing ? (
                    <Loading size="small" text="Publishing..." />
                  ) : (
                    `Publish Admission Results for ${selectedCourseData.name}`
                  )}
                </button>

                {pendingApplications.length > 0 && (
                  <p style={styles.pendingWarning}>
                    ⚠️ You have {pendingApplications.length} pending application(s). 
                    Please review all applications before publishing.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {!selectedCourse && courses.length === 0 && (
        <div style={styles.noSelection}>
          <h3 style={styles.noSelectionTitle}>No Courses Available</h3>
          <p>You need to create courses before you can publish admission results.</p>
        </div>
      )}

      {!selectedCourse && courses.length > 0 && (
        <div style={styles.noSelection}>
          <p>Please select a course to view and publish admission results.</p>
        </div>
      )}
    </div>
  );
};

const styles = {
  title: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    marginBottom: '0.5rem',
    color: '#1f2937',
  },
  subtitle: {
    color: '#6b7280',
    marginBottom: '2rem',
  },
  courseSelector: {
    marginBottom: '2rem',
  },
  label: {
    display: 'block',
    marginBottom: '0.5rem',
    fontWeight: '500',
    color: '#374151',
  },
  select: {
    width: '100%',
    maxWidth: '400px',
    padding: '0.75rem',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '0.875rem',
  },
  courseSummary: {
    backgroundColor: '#f8fafc',
    padding: '1.5rem',
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
    marginBottom: '2rem',
  },
  courseTitle: {
    fontSize: '1.25rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#1f2937',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  publishedBadge: {
    backgroundColor: '#10b981',
    color: 'white',
    padding: '0.5rem 1rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: '600',
  },
  summaryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '1rem',
  },
  summaryItem: {
    textAlign: 'center',
    padding: '1rem',
    backgroundColor: 'white',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
  },
  summaryNumber: {
    fontSize: '2rem',
    fontWeight: 'bold',
    color: '#667eea',
    marginBottom: '0.5rem',
  },
  summaryLabel: {
    color: '#6b7280',
    fontSize: '0.875rem',
  },
  publishInfo: {
    marginTop: '1rem',
    padding: '1rem',
    backgroundColor: '#f0fdf4',
    borderRadius: '6px',
    border: '1px solid #bbf7d0',
  },
  publishedNote: {
    color: '#065f46',
    fontWeight: '500',
    marginTop: '0.5rem',
  },
  resultsPreview: {
    marginBottom: '2rem',
  },
  previewTitle: {
    fontSize: '1.25rem',
    fontWeight: '600',
    marginBottom: '0.5rem',
    color: '#1f2937',
  },
  previewSubtitle: {
    color: '#6b7280',
    marginBottom: '1.5rem',
  },
  resultsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    marginBottom: '2rem',
  },
  resultCard: {
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '1.5rem',
    backgroundColor: 'white',
  },
  resultHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '1rem',
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: '1.125rem',
    fontWeight: '600',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  studentContact: {
    color: '#6b7280',
    margin: 0,
    fontSize: '0.875rem',
  },
  statusBadge: {
    color: 'white',
    padding: '0.5rem 1rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: '600',
  },
  resultDetails: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '0.75rem',
  },
  detailItem: {
    color: '#4b5563',
    fontSize: '0.875rem',
  },
  pendingAlert: {
    marginTop: '1rem',
    padding: '0.75rem',
    backgroundColor: '#fffbeb',
    borderRadius: '6px',
    border: '1px solid #fef3c7',
    color: '#92400e',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  publishSection: {
    padding: '1.5rem',
    backgroundColor: '#fffbeb',
    borderRadius: '8px',
    border: '1px solid #fef3c7',
  },
  publishWarning: {
    marginBottom: '1.5rem',
  },
  warningTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#92400e',
  },
  warningList: {
    color: '#92400e',
    paddingLeft: '1.5rem',
    lineHeight: '1.6',
  },
  publishButton: {
    backgroundColor: '#dc2626',
    color: 'white',
    padding: '1rem 2rem',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '1rem',
    fontWeight: '600',
    width: '100%',
    marginBottom: '1rem',
    minHeight: '54px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    backgroundColor: '#9ca3af',
    cursor: 'not-allowed',
  },
  pendingWarning: {
    color: '#dc2626',
    textAlign: 'center',
    fontWeight: '500',
  },
  noSelection: {
    textAlign: 'center',
    padding: '3rem',
    color: '#6b7280',
    backgroundColor: '#f9fafb',
    borderRadius: '8px',
    border: '1px dashed #d1d5db',
  },
  noSelectionTitle: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    marginBottom: '1rem',
    color: '#374151',
  },
  noResults: {
    textAlign: 'center',
    padding: '2rem',
    color: '#6b7280',
  },
  error: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '200px',
    color: '#ef4444',
    fontSize: '1.125rem',
  },
};

export default PublishAdmissions;