import React, { useState, useEffect } from 'react';
import { auth, db } from '../../firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  updateDoc, 
  doc,
  getDoc
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';

const ViewApplications = ({ instituteId }) => {
  const [applications, setApplications] = useState([]);
  const [filteredApplications, setFilteredApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [actionLoading, setActionLoading] = useState(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadApplications(currentUser.uid);
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    filterApplications();
  }, [applications, statusFilter, courseFilter]);

  const loadApplications = async (currentInstituteId) => {
    try {
      setLoading(true);
      
      // Load applications for this institute's courses only
      const applicationsQuery = query(
        collection(db, 'applications'),
        where('institutionId', '==', currentInstituteId)
      );
      
      const applicationsSnapshot = await getDocs(applicationsQuery);
      
      // Fetch detailed information for each application
      const applicationsData = await Promise.all(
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
          
          // Get course details
          let courseData = null;
          try {
            const courseDoc = await getDoc(doc(db, 'courses', application.courseId));
            if (courseDoc.exists()) {
              courseData = courseDoc.data();
            }
          } catch (error) {
            console.error('Error fetching course:', error);
          }
          
          // Get institution details
          let institutionData = null;
          try {
            const institutionDoc = await getDoc(doc(db, 'institutes', application.institutionId));
            if (institutionDoc.exists()) {
              institutionData = institutionDoc.data();
            }
          } catch (error) {
            console.error('Error fetching institution:', error);
          }
          
          return {
            id: docSnapshot.id,
            ...application,
            student: studentData,
            course: courseData,
            institution: institutionData
          };
        })
      );
      
      // Sort applications by applied date (newest first)
      applicationsData.sort((a, b) => new Date(b.appliedAt) - new Date(a.appliedAt));
      
      setApplications(applicationsData);
    } catch (error) {
      console.error('Error loading applications:', error);
      alert('Failed to load applications. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const filterApplications = () => {
    let filtered = applications;

    if (statusFilter !== 'all') {
      filtered = filtered.filter(app => app.status === statusFilter);
    }

    if (courseFilter !== 'all') {
      filtered = filtered.filter(app => app.course?.name === courseFilter);
    }

    setFilteredApplications(filtered);
  };

  const handleStatusChange = async (applicationId, newStatus) => {
    if (!user) {
      alert('Please log in to update application status');
      return;
    }

    setActionLoading(applicationId);
    
    try {
      // Verify application belongs to this institute
      const applicationDoc = await getDoc(doc(db, 'applications', applicationId));
      if (!applicationDoc.exists()) {
        alert('Application not found');
        return;
      }

      const applicationData = applicationDoc.data();
      if (applicationData.institutionId !== user.uid) {
        alert('Access denied: You can only manage applications for your institution');
        return;
      }

      // Update application status in Firestore
      await updateDoc(doc(db, 'applications', applicationId), {
        status: newStatus,
        reviewedAt: new Date(),
        reviewedBy: user.uid
      });

      // Create notification for student
      await updateApplicationNotification(applicationData.studentId, applicationId, newStatus);

      // Update local state
      setApplications(prev => prev.map(app =>
        app.id === applicationId ? { 
          ...app, 
          status: newStatus,
          reviewedAt: new Date()
        } : app
      ));
      
      alert(`Application ${newStatus} successfully`);
    } catch (error) {
      console.error('Error updating application status:', error);
      alert('Failed to update application status. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const updateApplicationNotification = async (studentId, applicationId, status) => {
    try {
      const notificationData = {
        studentId: studentId,
        type: 'application_update',
        message: `Your application has been ${status}`,
        applicationId: applicationId,
        status: status,
        createdAt: new Date(),
        isRead: false
      };

      await addDoc(collection(db, 'notifications'), notificationData);
    } catch (error) {
      console.error('Error creating notification:', error);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'admitted': 
      case 'approved': 
        return '#10b981';
      case 'rejected': return '#ef4444';
      case 'pending': return '#f59e0b';
      case 'waiting_list': return '#8b5cf6';
      default: return '#6b7280';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'admitted': 
      case 'approved': 
        return 'ADMITTED';
      case 'rejected': return 'REJECTED';
      case 'pending': return 'PENDING';
      case 'waiting_list': return 'WAITING LIST';
      default: return status.toUpperCase();
    }
  };

  const getCourses = () => {
    const uniqueCourses = [...new Set(applications
      .filter(app => app.course?.name)
      .map(app => app.course.name)
    )];
    return uniqueCourses;
  };

  const getStatusCounts = () => {
    const counts = {
      all: applications.length,
      pending: applications.filter(app => app.status === 'pending').length,
      admitted: applications.filter(app => app.status === 'admitted' || app.status === 'approved').length,
      rejected: applications.filter(app => app.status === 'rejected').length,
      waiting_list: applications.filter(app => app.status === 'waiting_list').length
    };
    return counts;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch (error) {
      return 'Invalid Date';
    }
  };

  const isStudentQualified = (application) => {
    if (!application.student?.highSchoolGrades || !application.course?.minimumGrade) {
      return false;
    }
    return application.student.highSchoolGrades >= application.course.minimumGrade;
  };

  const statusCounts = getStatusCounts();

  if (loading) {
    return <Loading text="Loading applications..." />;
  }

  if (!user) {
    return (
      <div style={styles.error}>
        <h2>Please log in to view applications</h2>
      </div>
    );
  }

  return (
    <div>
      <h2 style={styles.title}>Student Applications</h2>
      
      {/* Filters */}
      <div style={styles.filters}>
        <div style={styles.filterGroup}>
          <label style={styles.filterLabel}>Filter by Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={styles.filterSelect}
          >
            <option value="all">All Status ({statusCounts.all})</option>
            <option value="pending">Pending ({statusCounts.pending})</option>
            <option value="admitted">Admitted ({statusCounts.admitted})</option>
            <option value="rejected">Rejected ({statusCounts.rejected})</option>
            <option value="waiting_list">Waiting List ({statusCounts.waiting_list})</option>
          </select>
        </div>

        <div style={styles.filterGroup}>
          <label style={styles.filterLabel}>Filter by Course:</label>
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            style={styles.filterSelect}
          >
            <option value="all">All Courses</option>
            {getCourses().map(course => (
              <option key={course} value={course}>{course}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Applications List */}
      <div style={styles.applicationsList}>
        {filteredApplications.length === 0 ? (
          <div style={styles.noData}>
            <h3 style={styles.noDataTitle}>No Applications Found</h3>
            <p>
              {applications.length === 0 
                ? 'No applications have been submitted to your courses yet.' 
                : 'No applications match your current filters.'
              }
            </p>
          </div>
        ) : (
          filteredApplications.map(application => (
            <div key={application.id} style={styles.applicationCard}>
              <div style={styles.applicationHeader}>
                <div style={styles.studentInfo}>
                  <h3 style={styles.studentName}>
                    {application.student?.fullName || 'Student Information Not Available'}
                  </h3>
                  <p style={styles.studentContact}>
                    {application.student?.email || 'No email'} • {application.student?.phone || 'No phone'}
                  </p>
                  <p style={styles.applicationCourse}>
                    Applied for: <strong>{application.course?.name || 'Course Information Not Available'}</strong>
                  </p>
                </div>
                <div style={styles.applicationMeta}>
                  <span
                    style={{
                      ...styles.statusBadge,
                      backgroundColor: getStatusColor(application.status)
                    }}
                  >
                    {getStatusText(application.status)}
                  </span>
                  <p style={styles.applicationDate}>
                    Applied: {formatDate(application.appliedAt)}
                  </p>
                  {application.reviewedAt && (
                    <p style={styles.reviewedDate}>
                      Reviewed: {formatDate(application.reviewedAt)}
                    </p>
                  )}
                </div>
              </div>

              <div style={styles.applicationDetails}>
                <div style={styles.detailSection}>
                  <h4 style={styles.detailTitle}>Academic Information</h4>
                  <div style={styles.detailGrid}>
                    <div style={styles.detailItem}>
                      <strong>High School Grades:</strong> {application.student?.highSchoolGrades || 'N/A'}/4.0
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Course Minimum Grade:</strong> {application.course?.minimumGrade || 'N/A'}/4.0
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Qualified:</strong> 
                      <span style={{
                        color: isStudentQualified(application) ? '#10b981' : '#ef4444',
                        fontWeight: '600',
                        marginLeft: '0.5rem'
                      }}>
                        {isStudentQualified(application) ? 'YES' : 'NO'}
                      </span>
                    </div>
                  </div>
                </div>

                {application.student?.certificates && application.student.certificates.length > 0 && (
                  <div style={styles.detailSection}>
                    <h4 style={styles.detailTitle}>Certificates & Qualifications</h4>
                    <div style={styles.certificates}>
                      {application.student.certificates.map((cert, index) => (
                        <span key={index} style={styles.certificate}>
                          {cert}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {application.status === 'pending' && (
                <div style={styles.applicationActions}>
                  <button
                    style={{
                      ...styles.admitButton,
                      ...(!isStudentQualified(application) && styles.disabledButton)
                    }}
                    onClick={() => handleStatusChange(application.id, 'admitted')}
                    disabled={
                      actionLoading === application.id || 
                      !isStudentQualified(application)
                    }
                    title={
                      !isStudentQualified(application) 
                        ? 'Student does not meet minimum grade requirements'
                        : ''
                    }
                  >
                    {actionLoading === application.id ? 
                      <Loading size="small" text="" /> : 
                      'Admit'
                    }
                  </button>
                  <button
                    style={styles.waitlistButton}
                    onClick={() => handleStatusChange(application.id, 'waiting_list')}
                    disabled={actionLoading === application.id}
                  >
                    {actionLoading === application.id ? 
                      <Loading size="small" text="" /> : 
                      'Waitlist'
                    }
                  </button>
                  <button
                    style={styles.rejectButton}
                    onClick={() => handleStatusChange(application.id, 'rejected')}
                    disabled={actionLoading === application.id}
                  >
                    {actionLoading === application.id ? 
                      <Loading size="small" text="" /> : 
                      'Reject'
                    }
                  </button>
                </div>
              )}

              {application.status !== 'pending' && (
                <div style={styles.statusMessage}>
                  Application has been <strong>{application.status}</strong>
                  {(application.status === 'admitted' || application.status === 'approved') && (
                    <span style={styles.successNote}> - Student has been notified</span>
                  )}
                  {application.reason && (
                    <div style={styles.reasonBox}>
                      <strong>Reason:</strong> {application.reason}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Statistics */}
      {applications.length > 0 && (
        <div style={styles.statistics}>
          <h3 style={styles.statsTitle}>Application Statistics</h3>
          <div style={styles.statsGrid}>
            <div style={styles.statItem}>
              <div style={styles.statNumber}>{statusCounts.pending}</div>
              <div style={styles.statLabel}>Pending Review</div>
            </div>
            <div style={styles.statItem}>
              <div style={styles.statNumber}>{statusCounts.admitted}</div>
              <div style={styles.statLabel}>Admitted</div>
            </div>
            <div style={styles.statItem}>
              <div style={styles.statNumber}>{statusCounts.rejected}</div>
              <div style={styles.statLabel}>Rejected</div>
            </div>
            <div style={styles.statItem}>
              <div style={styles.statNumber}>{statusCounts.waiting_list}</div>
              <div style={styles.statLabel}>Waiting List</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  title: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    marginBottom: '1.5rem',
    color: '#1f2937',
  },
  filters: {
    display: 'flex',
    gap: '2rem',
    marginBottom: '2rem',
    padding: '1.5rem',
    backgroundColor: '#f8fafc',
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
    flexWrap: 'wrap',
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
  applicationsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
    marginBottom: '2rem',
  },
  noData: {
    textAlign: 'center',
    padding: '3rem',
    color: '#6b7280',
    backgroundColor: '#f9fafb',
    borderRadius: '8px',
    border: '1px dashed #d1d5db',
  },
  noDataTitle: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    marginBottom: '1rem',
    color: '#374151',
  },
  applicationCard: {
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '1.5rem',
    backgroundColor: 'white',
  },
  applicationHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '1rem',
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  studentContact: {
    color: '#6b7280',
    margin: '0 0 0.5rem 0',
    fontSize: '0.875rem',
  },
  applicationCourse: {
    color: '#667eea',
    fontWeight: '500',
    margin: 0,
  },
  applicationMeta: {
    textAlign: 'right',
  },
  statusBadge: {
    color: 'white',
    padding: '0.5rem 1rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: '600',
    display: 'inline-block',
    marginBottom: '0.5rem',
  },
  applicationDate: {
    color: '#6b7280',
    fontSize: '0.75rem',
    margin: 0,
  },
  reviewedDate: {
    color: '#6b7280',
    fontSize: '0.75rem',
    margin: '0.25rem 0 0 0',
    fontStyle: 'italic',
  },
  applicationDetails: {
    marginBottom: '1rem',
  },
  detailSection: {
    marginBottom: '1rem',
  },
  detailTitle: {
    fontSize: '1rem',
    fontWeight: '600',
    marginBottom: '0.75rem',
    color: '#374151',
  },
  detailGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '1rem',
  },
  detailItem: {
    color: '#4b5563',
    fontSize: '0.875rem',
  },
  certificates: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem',
  },
  certificate: {
    backgroundColor: '#e0e7ff',
    color: '#3730a3',
    padding: '0.5rem 1rem',
    borderRadius: '6px',
    fontSize: '0.875rem',
  },
  applicationActions: {
    display: 'flex',
    gap: '1rem',
    paddingTop: '1rem',
    borderTop: '1px solid #e5e7eb',
  },
  admitButton: {
    backgroundColor: '#10b981',
    color: 'white',
    padding: '0.75rem 1.5rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    minWidth: '100px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitlistButton: {
    backgroundColor: '#8b5cf6',
    color: 'white',
    padding: '0.75rem 1.5rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    minWidth: '100px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectButton: {
    backgroundColor: '#ef4444',
    color: 'white',
    padding: '0.75rem 1.5rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    minWidth: '100px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    backgroundColor: '#9ca3af',
    cursor: 'not-allowed',
  },
  statusMessage: {
    paddingTop: '1rem',
    borderTop: '1px solid #e5e7eb',
    color: '#6b7280',
    fontSize: '0.875rem',
  },
  successNote: {
    color: '#10b981',
    fontWeight: '600',
  },
  reasonBox: {
    marginTop: '0.5rem',
    padding: '0.75rem',
    backgroundColor: '#fef2f2',
    borderRadius: '6px',
    border: '1px solid #fecaca',
    color: '#dc2626',
    fontSize: '0.875rem',
  },
  statistics: {
    padding: '1.5rem',
    backgroundColor: '#f8fafc',
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
  },
  statsTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#374151',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '1rem',
  },
  statItem: {
    textAlign: 'center',
    padding: '1rem',
    backgroundColor: 'white',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
  },
  statNumber: {
    fontSize: '2rem',
    fontWeight: 'bold',
    color: '#667eea',
    marginBottom: '0.5rem',
  },
  statLabel: {
    color: '#6b7280',
    fontSize: '0.875rem',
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

export default ViewApplications;