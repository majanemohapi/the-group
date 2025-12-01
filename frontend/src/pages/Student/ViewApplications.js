import React, { useState, useEffect } from 'react';
import { auth, db } from '../../firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  doc, 
  getDoc,
  updateDoc,
  addDoc,
  serverTimestamp 
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';

const ViewApplications = ({ studentId }) => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [selectingInstitution, setSelectingInstitution] = useState(null);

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

  const loadApplications = async (currentStudentId) => {
    try {
      setLoading(true);
      
      // Get applications from Firestore
      const applicationsQuery = query(
        collection(db, 'applications'),
        where('studentId', '==', currentStudentId)
      );
      
      const applicationsSnapshot = await getDocs(applicationsQuery);
      
      // Fetch detailed information for each application
      const applicationsData = await Promise.all(
        applicationsSnapshot.docs.map(async (docSnapshot) => {
          const application = docSnapshot.data();
          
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
            course: courseData,
            institution: institutionData
          };
        })
      );
      
      // Sort applications by applied date (newest first)
      applicationsData.sort((a, b) => {
        const dateA = a.applicationDate?.toDate?.() || new Date(a.appliedAt || 0);
        const dateB = b.applicationDate?.toDate?.() || new Date(b.appliedAt || 0);
        return dateB - dateA;
      });
      
      setApplications(applicationsData);
    } catch (error) {
      console.error('Error loading applications:', error);
      alert('Failed to load applications. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectInstitution = async (applicationId) => {
    if (!window.confirm('Are you sure you want to select this institution? This will automatically withdraw your other applications.')) {
      return;
    }

    setSelectingInstitution(applicationId);

    try {
      // Find the selected application
      const selectedApplication = applications.find(app => app.id === applicationId);
      if (!selectedApplication) {
        throw new Error('Application not found');
      }

      // Get student document
      const studentQuery = query(collection(db, 'students'), where('uid', '==', studentId));
      const studentSnapshot = await getDocs(studentQuery);
      
      if (studentSnapshot.empty) {
        throw new Error('Student document not found');
      }

      const studentDoc = studentSnapshot.docs[0];

      // Update student with selected institution
      await updateDoc(doc(db, 'students', studentDoc.id), {
        selectedInstitutionId: selectedApplication.institutionId,
        selectedInstitutionName: selectedApplication.institution?.institutionName || selectedApplication.institution?.name,
        selectedCourseId: selectedApplication.courseId,
        selectedCourseName: selectedApplication.course?.name,
        admissionStatus: 'accepted',
        lastUpdated: serverTimestamp()
      });

      // Withdraw all other applications
      const otherApplications = applications.filter(app => app.id !== applicationId);
      const withdrawPromises = otherApplications.map(async (app) => {
        await updateDoc(doc(db, 'applications', app.id), {
          status: 'withdrawn',
          lastUpdated: serverTimestamp(),
          withdrawalReason: 'Automatically withdrawn after accepting another offer'
        });
      });

      await Promise.all(withdrawPromises);

      // Update the selected application status
      await updateDoc(doc(db, 'applications', applicationId), {
        status: 'accepted',
        lastUpdated: serverTimestamp()
      });

      // Create notification
      await addDoc(collection(db, 'notifications'), {
        type: 'institution_selected',
        studentId: studentId,
        institutionId: selectedApplication.institutionId,
        institutionName: selectedApplication.institution?.institutionName || selectedApplication.institution?.name,
        courseName: selectedApplication.course?.name,
        createdAt: serverTimestamp(),
        read: false
      });

      alert('Institution selected successfully! Your other applications have been withdrawn.');
      loadApplications(studentId); // Reload to reflect changes
    } catch (error) {
      console.error('Error selecting institution:', error);
      alert('Failed to select institution. Please try again.');
    } finally {
      setSelectingInstitution(null);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'admitted': return '#10b981';
      case 'accepted': return '#10b981';
      case 'rejected': return '#ef4444';
      case 'pending': return '#f59e0b';
      case 'waiting_list': return '#8b5cf6';
      case 'approved': return '#10b981';
      case 'withdrawn': return '#6b7280';
      default: return '#6b7280';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'admitted': return 'ADMITTED';
      case 'accepted': return 'ACCEPTED';
      case 'rejected': return 'REJECTED';
      case 'pending': return 'PENDING';
      case 'waiting_list': return 'WAITING LIST';
      case 'approved': return 'APPROVED';
      case 'withdrawn': return 'WITHDRAWN';
      default: return status?.toUpperCase() || 'UNKNOWN';
    }
  };

  const getStatusMessage = (application) => {
    switch (application.status) {
      case 'admitted':
      case 'approved':
      case 'accepted':
        return 'Congratulations! You have been admitted to this program.';
      case 'rejected':
        return `Unfortunately, your application was not successful. ${application.reason || 'Please try other institutions.'}`;
      case 'pending':
        return 'Your application is under review. Please check back later for updates.';
      case 'waiting_list':
        return 'You are on the waiting list. You will be notified if a spot becomes available.';
      case 'withdrawn':
        return 'This application has been withdrawn.';
      default:
        return 'Application status is being processed.';
    }
  };

  const getMultipleAdmissions = () => {
    const admittedApplications = applications.filter(app => 
      app.status === 'admitted' || app.status === 'approved'
    );
    
    if (admittedApplications.length > 1) {
      // Group by institution
      const institutions = {};
      admittedApplications.forEach(app => {
        if (!institutions[app.institutionId]) {
          institutions[app.institutionId] = [];
        }
        institutions[app.institutionId].push(app);
      });

      return institutions;
    }
    
    return null;
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return 'N/A';
    try {
      if (dateValue.toDate) {
        // Firestore timestamp
        return dateValue.toDate().toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
      } else {
        // String date
        return new Date(dateValue).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
      }
    } catch (error) {
      return 'Invalid Date';
    }
  };

  const formatCurrency = (amount) => {
    if (!amount) return 'N/A';
    return `LSL ${amount.toLocaleString()}`;
  };

  const multipleAdmissions = getMultipleAdmissions();

  if (loading) {
    return <Loading text="Loading your applications..." />;
  }

  if (!user) {
    return (
      <div style={styles.error}>
        <h2>Please log in to view your applications</h2>
      </div>
    );
  }

  return (
    <div>
      <h2 style={styles.title}>My Applications</h2>
      
      {/* Multiple Admissions Warning */}
      {multipleAdmissions && (
        <div style={styles.multipleAdmissionsWarning}>
          <h3 style={styles.warningTitle}>🎓 Multiple Admissions Received!</h3>
          <p style={styles.warningText}>
            You have been admitted to multiple institutions. Please select one institution to proceed.
            Your other applications will be automatically withdrawn.
          </p>
          <div style={styles.institutionSelection}>
            {Object.entries(multipleAdmissions).map(([institutionId, institutionApps]) => (
              <div key={institutionId} style={styles.institutionOption}>
                <h4 style={styles.institutionName}>
                  {institutionApps[0].institution?.institutionName || institutionApps[0].institution?.name || 'Unknown Institution'}
                </h4>
                <div style={styles.courseList}>
                  {institutionApps.map(app => (
                    <div key={app.id} style={styles.courseOption}>
                      <span>{app.course?.name || 'Unknown Course'}</span>
                      <button
                        style={styles.selectButton}
                        onClick={() => handleSelectInstitution(app.id)}
                        disabled={selectingInstitution === app.id}
                      >
                        {selectingInstitution === app.id ? (
                          <Loading size="small" text="" />
                        ) : (
                          'Select This Program'
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Applications List */}
      <div style={styles.applicationsList}>
        {applications.length === 0 ? (
          <div style={styles.noApplications}>
            <h3 style={styles.noApplicationsTitle}>No Applications Yet</h3>
            <p>You haven't applied to any courses yet.</p>
            <p>Start by browsing available courses and submitting applications!</p>
          </div>
        ) : (
          applications.map(application => (
            <div key={application.id} style={styles.applicationCard}>
              <div style={styles.applicationHeader}>
                <div style={styles.courseInfo}>
                  <h3 style={styles.courseName}>
                    {application.course?.name || 'Course Information Not Available'}
                  </h3>
                  <p style={styles.institutionName}>
                    {application.institution?.institutionName || application.institution?.name || 'Institution Information Not Available'}
                  </p>
                  <p style={styles.applicationDate}>
                    Applied: {formatDate(application.applicationDate || application.appliedAt)}
                  </p>
                </div>
                <div style={styles.statusSection}>
                  <span
                    style={{
                      ...styles.statusBadge,
                      backgroundColor: getStatusColor(application.status)
                    }}
                  >
                    {getStatusText(application.status)}
                  </span>
                  {application.resultsPublished && (
                    <span style={styles.publishedBadge}>
                      RESULTS PUBLISHED
                    </span>
                  )}
                </div>
              </div>

              <div style={styles.applicationDetails}>
                <div style={styles.detailGrid}>
                  <div style={styles.detailItem}>
                    <strong>Duration:</strong> {application.course?.duration || 'N/A'}
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Annual Fees:</strong> {formatCurrency(application.course?.fees)}
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Location:</strong> {application.institution?.location || 'N/A'}
                  </div>
                  {(application.admittedAt || application.reviewedAt || application.lastUpdated) && (
                    <div style={styles.detailItem}>
                      <strong>Updated On:</strong> {formatDate(application.admittedAt || application.reviewedAt || application.lastUpdated)}
                    </div>
                  )}
                </div>

                <div style={styles.statusMessage}>
                  {getStatusMessage(application)}
                </div>

                {(application.status === 'admitted' || application.status === 'approved') && !multipleAdmissions && (
                  <div style={styles.admissionActions}>
                    <button
                      style={styles.acceptButton}
                      onClick={() => handleSelectInstitution(application.id)}
                      disabled={selectingInstitution === application.id}
                    >
                      {selectingInstitution === application.id ? (
                        <Loading size="small" text="" />
                      ) : (
                        'Accept Admission Offer'
                      )}
                    </button>
                    <p style={styles.actionNote}>
                      By accepting, you will automatically withdraw your other applications
                    </p>
                  </div>
                )}

                {application.status === 'waiting_list' && (
                  <div style={styles.waitlistInfo}>
                    <p style={styles.waitlistNote}>
                      📋 You are on the waiting list. The institution will contact you if a spot becomes available.
                    </p>
                  </div>
                )}

                {application.reason && (
                  <div style={styles.reasonBox}>
                    <strong>Additional Information:</strong> {application.reason}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Application Statistics */}
      {applications.length > 0 && (
        <div style={styles.statistics}>
          <h3 style={styles.statsTitle}>Application Summary</h3>
          <div style={styles.statsGrid}>
            <div style={styles.statItem}>
              <div style={styles.statNumber}>{applications.length}</div>
              <div style={styles.statLabel}>Total Applications</div>
            </div>
            <div style={styles.statItem}>
              <div style={{...styles.statNumber, color: '#10b981'}}>
                {applications.filter(app => app.status === 'admitted' || app.status === 'approved' || app.status === 'accepted').length}
              </div>
              <div style={styles.statLabel}>Admitted</div>
            </div>
            <div style={styles.statItem}>
              <div style={{...styles.statNumber, color: '#f59e0b'}}>
                {applications.filter(app => app.status === 'pending').length}
              </div>
              <div style={styles.statLabel}>Pending</div>
            </div>
            <div style={styles.statItem}>
              <div style={{...styles.statNumber, color: '#ef4444'}}>
                {applications.filter(app => app.status === 'rejected').length}
              </div>
              <div style={styles.statLabel}>Rejected</div>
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
  multipleAdmissionsWarning: {
    backgroundColor: '#fef3c7',
    border: '2px solid #f59e0b',
    borderRadius: '8px',
    padding: '1.5rem',
    marginBottom: '2rem',
  },
  warningTitle: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    color: '#92400e',
    marginBottom: '0.5rem',
  },
  warningText: {
    color: '#92400e',
    marginBottom: '1rem',
  },
  institutionSelection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  institutionOption: {
    backgroundColor: 'white',
    padding: '1rem',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
  },
  institutionName: {
    fontSize: '1.125rem',
    fontWeight: '600',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  courseList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  courseOption: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.75rem',
    backgroundColor: '#f8fafc',
    borderRadius: '4px',
  },
  selectButton: {
    backgroundColor: '#10b981',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    minWidth: '120px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applicationsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
    marginBottom: '2rem',
  },
  noApplications: {
    textAlign: 'center',
    padding: '3rem',
    color: '#6b7280',
    backgroundColor: '#f9fafb',
    borderRadius: '8px',
    border: '1px dashed #d1d5db',
  },
  noApplicationsTitle: {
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
  courseInfo: {
    flex: 1,
  },
  courseName: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  institutionName: {
    color: '#667eea',
    fontWeight: '500',
    margin: '0 0 0.5rem 0',
  },
  applicationDate: {
    color: '#6b7280',
    fontSize: '0.875rem',
    margin: 0,
  },
  statusSection: {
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
  publishedBadge: {
    backgroundColor: '#3b82f6',
    color: 'white',
    padding: '0.25rem 0.75rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: '600',
  },
  applicationDetails: {
    marginTop: '1rem',
  },
  detailGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '1rem',
    marginBottom: '1rem',
    padding: '1rem',
    backgroundColor: '#f8fafc',
    borderRadius: '6px',
  },
  detailItem: {
    color: '#4b5563',
    fontSize: '0.875rem',
  },
  statusMessage: {
    padding: '1rem',
    backgroundColor: '#f8fafc',
    borderRadius: '6px',
    marginBottom: '1rem',
    color: '#4b5563',
    borderLeft: '4px solid #667eea',
  },
  admissionActions: {
    textAlign: 'center',
    padding: '1rem',
    backgroundColor: '#f0f9ff',
    borderRadius: '6px',
    border: '1px solid #e0f2fe',
  },
  acceptButton: {
    backgroundColor: '#10b981',
    color: 'white',
    padding: '0.75rem 2rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '1rem',
    fontWeight: '600',
    marginBottom: '0.5rem',
    minWidth: '180px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionNote: {
    color: '#0369a1',
    fontSize: '0.875rem',
    margin: 0,
  },
  waitlistInfo: {
    padding: '1rem',
    backgroundColor: '#faf5ff',
    borderRadius: '6px',
    border: '1px solid #e9d5ff',
  },
  waitlistNote: {
    color: '#7c3aed',
    margin: 0,
    fontSize: '0.875rem',
  },
  reasonBox: {
    padding: '1rem',
    backgroundColor: '#fef2f2',
    borderRadius: '6px',
    border: '1px solid #fecaca',
    color: '#dc2626',
    fontSize: '0.875rem',
  },
  statistics: {
    backgroundColor: '#f8fafc',
    padding: '1.5rem',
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