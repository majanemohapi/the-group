import React, { useState, useEffect } from 'react';
import { auth, db } from '../../firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs,
  doc,
  updateDoc,
  deleteDoc
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';

const ViewJobs = ({ companyId }) => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(null);
  const [deletingJob, setDeletingJob] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadJobs(currentUser.uid);
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const loadJobs = async (currentCompanyId) => {
    try {
      setLoading(true);
      
      // Get jobs from Firestore for this company (without ordering to avoid index requirement)
      const jobsQuery = query(
        collection(db, 'jobs'),
        where('companyId', '==', currentCompanyId)
        // Removed orderBy to avoid index requirement
      );
      
      const jobsSnapshot = await getDocs(jobsQuery);
      
      // Load applicant counts for each job
      const jobsData = await Promise.all(
        jobsSnapshot.docs.map(async (docSnapshot) => {
          const job = docSnapshot.data();
          
          // Get applicant count for this job
          let applicantCount = 0;
          try {
            const applicationsQuery = query(
              collection(db, 'jobApplications'),
              where('jobId', '==', docSnapshot.id)
            );
            const applicationsSnapshot = await getDocs(applicationsQuery);
            applicantCount = applicationsSnapshot.size;
          } catch (error) {
            console.error('Error loading applicants for job:', docSnapshot.id, error);
          }
          
          return {
            id: docSnapshot.id,
            ...job,
            applicants: applicantCount,
            // Ensure all required fields exist
            title: job.title || '',
            description: job.description || '',
            location: job.location || '',
            salary: job.salary || 0,
            minGPA: job.minGPA || 0,
            minExperience: job.minExperience || 0,
            requiredCertificates: job.requiredCertificates || [],
            requirements: job.requirements || [],
            status: job.status || 'active'
          };
        })
      );
      
      // Sort locally by creation date (newest first)
      jobsData.sort((a, b) => {
        const dateA = a.createdAt?.toDate?.() || new Date(a.createdAt || 0);
        const dateB = b.createdAt?.toDate?.() || new Date(b.createdAt || 0);
        return dateB - dateA;
      });
      
      setJobs(jobsData);
    } catch (error) {
      console.error('Error loading jobs:', error);
      alert('Failed to load jobs. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (jobId, newStatus) => {
    setUpdatingStatus(jobId);
    
    try {
      // Update job status in Firestore
      await updateDoc(doc(db, 'jobs', jobId), {
        status: newStatus,
        updatedAt: new Date()
      });

      // Update local state
      setJobs(prev => prev.map(job =>
        job.id === jobId ? { ...job, status: newStatus } : job
      ));
      
      alert(`Job ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully`);
    } catch (error) {
      console.error('Error updating job status:', error);
      alert('Failed to update job status');
    } finally {
      setUpdatingStatus(null);
    }
  };

  const handleDeleteJob = async (jobId) => {
    if (!window.confirm('Are you sure you want to delete this job? This action cannot be undone.')) {
      return;
    }

    setDeletingJob(jobId);
    
    try {
      // First, check if there are any applications for this job
      let applicationCount = 0;
      try {
        const applicationsQuery = query(
          collection(db, 'jobApplications'),
          where('jobId', '==', jobId)
        );
        const applicationsSnapshot = await getDocs(applicationsQuery);
        applicationCount = applicationsSnapshot.size;
      } catch (error) {
        console.error('Error checking applications:', error);
      }

      if (applicationCount > 0) {
        if (!window.confirm(`This job has ${applicationCount} application(s). Deleting it will also remove all applications. Continue?`)) {
          setDeletingJob(null);
          return;
        }
        
        // Delete all applications for this job
        try {
          const applicationsQuery = query(
            collection(db, 'jobApplications'),
            where('jobId', '==', jobId)
          );
          const applicationsSnapshot = await getDocs(applicationsQuery);
          const deletePromises = applicationsSnapshot.docs.map(doc => 
            deleteDoc(doc.ref)
          );
          await Promise.all(deletePromises);
        } catch (error) {
          console.error('Error deleting applications:', error);
          // Continue with job deletion even if application deletion fails
        }
      }

      // Delete the job
      await deleteDoc(doc(db, 'jobs', jobId));
      
      // Update local state
      setJobs(prev => prev.filter(job => job.id !== jobId));
      alert('Job deleted successfully');
    } catch (error) {
      console.error('Error deleting job:', error);
      alert('Failed to delete job');
    } finally {
      setDeletingJob(null);
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'Unknown date';
    try {
      if (timestamp.toDate) {
        // Firestore timestamp
        return timestamp.toDate().toLocaleDateString();
      } else {
        // String date
        return new Date(timestamp).toLocaleDateString();
      }
    } catch (error) {
      return 'Invalid date';
    }
  };

  const formatCurrency = (amount) => {
    if (!amount || amount === 0) return 'Not specified';
    return `LSL ${amount.toLocaleString()}`;
  };

  if (loading) {
    return <Loading text="Loading your jobs..." />;
  }

  if (!user) {
    return (
      <div style={styles.error}>
        <h2>Please log in to view your jobs</h2>
      </div>
    );
  }

  return (
    <div>
      <h2 style={styles.title}>My Job Postings</h2>
      <p style={styles.subtitle}>Manage your active and inactive job postings</p>

      {/* Job Statistics */}
      {jobs.length > 0 && (
        <div style={styles.statsGrid}>
          <div style={styles.statCard}>
            <div style={styles.statNumber}>{jobs.length}</div>
            <div style={styles.statLabel}>Total Jobs</div>
          </div>
          <div style={styles.statCard}>
            <div style={{...styles.statNumber, color: '#10b981'}}>
              {jobs.filter(job => job.status === 'active').length}
            </div>
            <div style={styles.statLabel}>Active Jobs</div>
          </div>
          <div style={styles.statCard}>
            <div style={{...styles.statNumber, color: '#f59e0b'}}>
              {jobs.filter(job => job.status === 'inactive').length}
            </div>
            <div style={styles.statLabel}>Inactive Jobs</div>
          </div>
          <div style={styles.statCard}>
            <div style={{...styles.statNumber, color: '#667eea'}}>
              {jobs.reduce((total, job) => total + (job.applicants || 0), 0)}
            </div>
            <div style={styles.statLabel}>Total Applicants</div>
          </div>
        </div>
      )}

      <div style={styles.jobsList}>
        {jobs.length === 0 ? (
          <div style={styles.noData}>
            <h3 style={styles.noDataTitle}>No Jobs Posted Yet</h3>
            <p>You haven't posted any jobs yet.</p>
            <p>Start by posting your first job opportunity in the "Post Jobs" section!</p>
          </div>
        ) : (
          jobs.map(job => (
            <div key={job.id} style={styles.jobCard}>
              <div style={styles.jobHeader}>
                <div style={styles.jobMainInfo}>
                  <h3 style={styles.jobTitle}>{job.title}</h3>
                  <div style={styles.jobMeta}>
                    <span style={styles.jobLocation}>📍 {job.location}</span>
                    <span style={styles.jobSalary}>💰 {formatCurrency(job.salary)}</span>
                    <span style={styles.jobApplicants}>👥 {job.applicants || 0} applicants</span>
                    <span style={styles.jobDate}>
                      📅 Posted: {formatDate(job.createdAt || job.postedAt)}
                    </span>
                  </div>
                </div>
                <div style={styles.jobStatus}>
                  <span
                    style={{
                      ...styles.statusBadge,
                      backgroundColor: job.status === 'active' ? '#10b981' : '#6b7280'
                    }}
                  >
                    {job.status?.toUpperCase() || 'ACTIVE'}
                  </span>
                  {job.updatedAt && (
                    <p style={styles.updatedDate}>
                      Updated: {formatDate(job.updatedAt)}
                    </p>
                  )}
                </div>
              </div>

              <div style={styles.jobDescription}>
                <p>{job.description}</p>
              </div>

              <div style={styles.jobRequirements}>
                <div style={styles.requirementsGrid}>
                  <div style={styles.requirementItem}>
                    <strong>Minimum GPA:</strong> {job.minGPA || 'Not specified'}
                  </div>
                  <div style={styles.requirementItem}>
                    <strong>Experience Required:</strong> {job.minExperience || 0} years
                  </div>
                  <div style={styles.requirementItem}>
                    <strong>Job Type:</strong> {job.jobType || 'Full-time'}
                  </div>
                  {job.deadline && (
                    <div style={styles.requirementItem}>
                      <strong>Application Deadline:</strong> {formatDate(job.deadline)}
                    </div>
                  )}
                </div>

                {job.requiredCertificates && job.requiredCertificates.length > 0 && (
                  <div style={styles.requirementSection}>
                    <strong>Required Certificates:</strong>
                    <div style={styles.certificates}>
                      {job.requiredCertificates.map((cert, index) => (
                        <span key={index} style={styles.certificate}>
                          {cert}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {job.requirements && job.requirements.length > 0 && (
                  <div style={styles.requirementSection}>
                    <strong>Requirements:</strong>
                    <ul style={styles.requirementsList}>
                      {job.requirements.map((req, index) => (
                        <li key={index}>{req}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {job.responsibilities && job.responsibilities.length > 0 && (
                  <div style={styles.requirementSection}>
                    <strong>Responsibilities:</strong>
                    <ul style={styles.requirementsList}>
                      {job.responsibilities.map((resp, index) => (
                        <li key={index}>{resp}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div style={styles.jobActions}>
                <button
                  style={
                    job.status === 'active' 
                      ? styles.deactivateButton 
                      : styles.activateButton
                  }
                  onClick={() => handleStatusChange(
                    job.id, 
                    job.status === 'active' ? 'inactive' : 'active'
                  )}
                  disabled={updatingStatus === job.id}
                >
                  {updatingStatus === job.id ? (
                    <Loading size="small" text="" />
                  ) : job.status === 'active' ? (
                    'Deactivate'
                  ) : (
                    'Activate'
                  )}
                </button>
                
                <button
                  style={styles.viewApplicantsButton}
                  onClick={() => {
                    // Navigate to applicants view for this job
                    alert(`View applicants for: ${job.title}`);
                    // window.location.href = `/company/applicants/${job.id}`;
                  }}
                >
                  View Applicants ({job.applicants || 0})
                </button>
                
                <button
                  style={styles.editButton}
                  onClick={() => {
                    // Edit job functionality
                    alert(`Edit job: ${job.title}`);
                    // window.location.href = `/company/edit-job/${job.id}`;
                  }}
                >
                  Edit
                </button>
                
                <button
                  style={styles.deleteButton}
                  onClick={() => handleDeleteJob(job.id)}
                  disabled={deletingJob === job.id}
                >
                  {deletingJob === job.id ? (
                    <Loading size="small" text="" />
                  ) : (
                    'Delete'
                  )}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div style={styles.helpSection}>
        <h3 style={styles.helpTitle}>Job Management Tips</h3>
        <ul style={styles.helpList}>
          <li>✅ <strong>Active</strong> jobs are visible to students and receive applications</li>
          <li>❌ <strong>Inactive</strong> jobs are hidden from students but can be reactivated</li>
          <li>📊 The system automatically filters and shows only qualified applicants</li>
          <li>👥 Monitor applicant numbers to gauge job popularity</li>
          <li>⏰ Set application deadlines to create urgency</li>
          <li>📝 Keep job descriptions clear and requirements realistic</li>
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
    marginBottom: '0.5rem',
    color: '#1f2937',
  },
  subtitle: {
    color: '#6b7280',
    marginBottom: '2rem',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '1rem',
    marginBottom: '2rem',
  },
  statCard: {
    backgroundColor: 'white',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '1.5rem',
    textAlign: 'center',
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
  jobsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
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
  jobCard: {
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '1.5rem',
    backgroundColor: 'white',
  },
  jobHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '1rem',
  },
  jobMainInfo: {
    flex: 1,
  },
  jobTitle: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  jobMeta: {
    display: 'flex',
    gap: '1rem',
    flexWrap: 'wrap',
  },
  jobLocation: {
    color: '#6b7280',
    fontSize: '0.875rem',
  },
  jobSalary: {
    color: '#059669',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  jobApplicants: {
    color: '#667eea',
    fontSize: '0.875rem',
  },
  jobDate: {
    color: '#6b7280',
    fontSize: '0.875rem',
  },
  jobStatus: {
    textAlign: 'right',
  },
  statusBadge: {
    color: 'white',
    padding: '0.25rem 0.75rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: '600',
    display: 'inline-block',
    marginBottom: '0.5rem',
  },
  updatedDate: {
    color: '#6b7280',
    fontSize: '0.75rem',
    margin: 0,
  },
  jobDescription: {
    marginBottom: '1rem',
    color: '#4b5563',
    lineHeight: '1.5',
  },
  jobRequirements: {
    backgroundColor: '#f8fafc',
    padding: '1rem',
    borderRadius: '6px',
    marginBottom: '1rem',
  },
  requirementsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '0.5rem',
    marginBottom: '1rem',
  },
  requirementItem: {
    color: '#4b5563',
    fontSize: '0.875rem',
  },
  requirementSection: {
    marginBottom: '0.75rem',
  },
  certificates: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem',
    marginTop: '0.25rem',
  },
  certificate: {
    backgroundColor: '#e0e7ff',
    color: '#3730a3',
    padding: '0.25rem 0.5rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
  },
  requirementsList: {
    margin: '0.25rem 0 0 1rem',
    color: '#4b5563',
    fontSize: '0.875rem',
  },
  jobActions: {
    display: 'flex',
    gap: '0.75rem',
    flexWrap: 'wrap',
  },
  activateButton: {
    backgroundColor: '#10b981',
    color: 'white',
    padding: '0.5rem 1rem',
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
  deactivateButton: {
    backgroundColor: '#f59e0b',
    color: 'white',
    padding: '0.5rem 1rem',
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
  viewApplicantsButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  editButton: {
    backgroundColor: '#6b7280',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  deleteButton: {
    backgroundColor: '#ef4444',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    minWidth: '80px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpSection: {
    marginTop: '3rem',
    padding: '1.5rem',
    backgroundColor: '#f0f9ff',
    borderRadius: '8px',
    border: '1px solid #e0f2fe',
  },
  helpTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#0369a1',
  },
  helpList: {
    color: '#0c4a6e',
    lineHeight: '1.6',
    paddingLeft: '1rem',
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

export default ViewJobs;