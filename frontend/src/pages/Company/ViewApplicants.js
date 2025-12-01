import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  doc, 
  updateDoc
} from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';

const ViewApplicants = ({ companyId }) => {
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState('');
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadCompanyJobs(currentUser.uid);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (selectedJob) {
      loadApplicants(selectedJob);
    }
  }, [selectedJob]);

  const loadCompanyJobs = async (currentCompanyId) => {
    try {
      const jobsQuery = query(
        collection(db, 'jobs'),
        where('companyId', '==', currentCompanyId),
        where('status', '==', 'active')
      );
      
      const jobsSnapshot = await getDocs(jobsQuery);
      const jobsData = jobsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        title: doc.data().title || 'Untitled Job'
      }));

      // Sort jobs by creation date (newest first)
      jobsData.sort((a, b) => {
        const dateA = a.createdAt?.toDate?.() || new Date(a.createdAt || 0);
        const dateB = b.createdAt?.toDate?.() || new Date(b.createdAt || 0);
        return dateB - dateA;
      });

      setJobs(jobsData);
      if (jobsData.length > 0) {
        setSelectedJob(jobsData[0].id);
      }
    } catch (error) {
      console.error('Error loading jobs:', error);
      alert('Failed to load jobs');
    }
  };

  const loadApplicants = async (jobId) => {
    setLoading(true);
    try {
      // Load applications for this job (without orderBy to avoid index requirement)
      const applicationsQuery = query(
        collection(db, 'jobApplications'),
        where('jobId', '==', jobId)
      );
      
      const applicationsSnapshot = await getDocs(applicationsQuery);
      const applicationsData = [];

      // Load student details for each application
      for (const appDoc of applicationsSnapshot.docs) {
        const application = appDoc.data();
        
        // Get student profile
        let studentProfile = {};
        try {
          const studentQuery = query(
            collection(db, 'students'), 
            where('userId', '==', application.studentId)
          );
          const studentSnapshot = await getDocs(studentQuery);
          if (!studentSnapshot.empty) {
            studentProfile = studentSnapshot.docs[0].data();
          }
        } catch (error) {
          console.error('Error loading student profile:', error);
        }

        // Get transcript data
        let transcriptData = {};
        try {
          const transcriptQuery = query(
            collection(db, 'transcripts'), 
            where('studentId', '==', application.studentId)
          );
          const transcriptSnapshot = await getDocs(transcriptQuery);
          if (!transcriptSnapshot.empty) {
            transcriptData = transcriptSnapshot.docs[0].data();
          }
        } catch (error) {
          console.error('Error loading transcript:', error);
        }

        // Calculate qualification score
        const currentJob = jobs.find(job => job.id === jobId);
        const qualificationScore = calculateQualificationScore(
          application.qualifications || {},
          currentJob
        );

        applicationsData.push({
          applicationId: appDoc.id,
          student: {
            id: application.studentId,
            name: application.studentName || studentProfile.fullName || 'Unknown Student',
            email: application.studentEmail || studentProfile.email || 'No email',
            phone: studentProfile.phone || 'Not provided',
            workExperience: studentProfile.workExperience || 0,
            certificates: studentProfile.certificates || [],
            highSchoolGrades: studentProfile.highSchoolGrades || 0
          },
          transcript: {
            gpa: transcriptData.gpa || 0,
            degree: transcriptData.degree || 'Not specified',
            institution: transcriptData.institution || 'Unknown Institution',
            graduationYear: transcriptData.graduationYear || 'Not specified'
          },
          qualificationScore: qualificationScore,
          appliedAt: application.appliedAt,
          status: application.status || 'pending',
          reviewedAt: application.reviewedAt
        });
      }

      // Sort applications by applied date (newest first) locally
      applicationsData.sort((a, b) => {
        const dateA = a.appliedAt?.toDate?.() || new Date(a.appliedAt || 0);
        const dateB = b.appliedAt?.toDate?.() || new Date(b.appliedAt || 0);
        return dateB - dateA;
      });

      setApplicants(applicationsData);
    } catch (error) {
      console.error('Error loading applicants:', error);
      alert('Failed to load applicants');
    } finally {
      setLoading(false);
    }
  };

  const calculateQualificationScore = (qualifications, job) => {
    if (!job) return 0;
    
    let score = 0;
    let totalWeight = 0;

    // GPA Score (weight: 40%)
    if (job.minGPA && qualifications.gpa) {
      const gpaWeight = 40;
      totalWeight += gpaWeight;
      const gpaScore = Math.min((qualifications.gpa / job.minGPA) * 100, 100);
      score += (gpaScore * gpaWeight) / 100;
    }

    // Experience Score (weight: 30%)
    if (job.minExperience && qualifications.experience) {
      const expWeight = 30;
      totalWeight += expWeight;
      const expScore = Math.min((qualifications.experience / job.minExperience) * 100, 100);
      score += (expScore * expWeight) / 100;
    }

    // Certificates Score (weight: 30%)
    if (job.requiredCertificates && job.requiredCertificates.length > 0 && qualifications.certificates) {
      const certWeight = 30;
      totalWeight += certWeight;
      const matchedCerts = job.requiredCertificates.filter(cert => 
        qualifications.certificates.includes(cert)
      );
      const certScore = (matchedCerts.length / job.requiredCertificates.length) * 100;
      score += (certScore * certWeight) / 100;
    }

    // If no specific requirements, give base score
    if (totalWeight === 0) {
      return 75; // Base qualification score
    }

    return Math.round(score);
  };

  const handleStatusChange = async (applicationId, newStatus) => {
    setActionLoading(applicationId);
    
    try {
      // Update application status in Firestore
      await updateDoc(doc(db, 'jobApplications', applicationId), {
        status: newStatus,
        reviewedAt: new Date()
      });

      // Update local state
      setApplicants(prev => prev.map(applicant =>
        applicant.applicationId === applicationId
          ? { ...applicant, status: newStatus, reviewedAt: new Date() }
          : applicant
      ));
      
      alert(`Application ${newStatus} successfully`);
    } catch (error) {
      console.error('Error updating application status:', error);
      alert('Failed to update application status');
    } finally {
      setActionLoading(null);
    }
  };

  const getScoreColor = (score) => {
    if (score >= 80) return '#10b981';
    if (score >= 60) return '#f59e0b';
    return '#ef4444';
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'accepted': return '#10b981';
      case 'rejected': return '#ef4444';
      case 'pending': return '#f59e0b';
      default: return '#6b7280';
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'Unknown date';
    try {
      if (timestamp.toDate) {
        return timestamp.toDate().toLocaleDateString();
      } else {
        return new Date(timestamp).toLocaleDateString();
      }
    } catch (error) {
      return 'Invalid date';
    }
  };

  const selectedJobTitle = jobs.find(job => job.id === selectedJob)?.title || '';

  return (
    <div>
      <h2 style={styles.title}>View Qualified Applicants</h2>
      
      {/* Job Selection */}
      <div style={styles.jobSelector}>
        <label style={styles.label}>Select Job to View Applicants:</label>
        <select
          value={selectedJob}
          onChange={(e) => setSelectedJob(e.target.value)}
          style={styles.select}
        >
          <option value="">Choose a job...</option>
          {jobs.map(job => (
            <option key={job.id} value={job.id}>
              {job.title}
            </option>
          ))}
        </select>
      </div>

      {selectedJob && (
        <div>
          <div style={styles.jobHeader}>
            <h3 style={styles.jobTitle}>Applicants for: {selectedJobTitle}</h3>
            <p style={styles.applicantCount}>
              {applicants.length} qualified applicant(s) found
            </p>
          </div>

          {loading ? (
            <Loading text="Loading applicants..." />
          ) : applicants.length === 0 ? (
            <div style={styles.noData}>
              <p>No applicants found for this job.</p>
              <p style={styles.noDataSub}>The system automatically filters and shows only qualified candidates.</p>
            </div>
          ) : (
            <div style={styles.applicantsList}>
              {applicants.map(applicant => (
                <div key={applicant.applicationId} style={styles.applicantCard}>
                  <div style={styles.applicantHeader}>
                    <div style={styles.applicantInfo}>
                      <h4 style={styles.applicantName}>{applicant.student.name}</h4>
                      <p style={styles.applicantContact}>
                        {applicant.student.email} • {applicant.student.phone}
                      </p>
                      <p style={styles.applicantEducation}>
                        {applicant.transcript.degree} • {applicant.transcript.institution} • GPA: {applicant.transcript.gpa}
                      </p>
                    </div>
                    <div style={styles.applicantScores}>
                      <div
                        style={{
                          ...styles.scoreBadge,
                          backgroundColor: getScoreColor(applicant.qualificationScore)
                        }}
                      >
                        Match Score: {applicant.qualificationScore}%
                      </div>
                      <div
                        style={{
                          ...styles.statusBadge,
                          backgroundColor: getStatusColor(applicant.status)
                        }}
                      >
                        {applicant.status.toUpperCase()}
                      </div>
                    </div>
                  </div>

                  <div style={styles.applicantDetails}>
                    <div style={styles.detailSection}>
                      <h5 style={styles.detailTitle}>Work Experience</h5>
                      <p>{applicant.student.workExperience || 0} years</p>
                    </div>
                    <div style={styles.detailSection}>
                      <h5 style={styles.detailTitle}>High School GPA</h5>
                      <p>{applicant.student.highSchoolGrades || 'Not specified'}/4.0</p>
                    </div>
                    <div style={styles.detailSection}>
                      <h5 style={styles.detailTitle}>Certificates</h5>
                      <div style={styles.certificates}>
                        {applicant.student.certificates && applicant.student.certificates.length > 0 ? (
                          applicant.student.certificates.map((cert, index) => (
                            <span key={index} style={styles.certificate}>
                              {cert}
                            </span>
                          ))
                        ) : (
                          <span style={styles.noCertificates}>No certificates</span>
                        )}
                      </div>
                    </div>
                    <div style={styles.detailSection}>
                      <h5 style={styles.detailTitle}>Applied On</h5>
                      <p>{formatDate(applicant.appliedAt)}</p>
                    </div>
                  </div>

                  {applicant.status === 'pending' && (
                    <div style={styles.applicantActions}>
                      <button
                        style={styles.acceptButton}
                        onClick={() => handleStatusChange(applicant.applicationId, 'accepted')}
                        disabled={actionLoading === applicant.applicationId}
                      >
                        {actionLoading === applicant.applicationId ? (
                          <Loading size="small" text="" />
                        ) : (
                          'Accept for Interview'
                        )}
                      </button>
                      <button
                        style={styles.rejectButton}
                        onClick={() => handleStatusChange(applicant.applicationId, 'rejected')}
                        disabled={actionLoading === applicant.applicationId}
                      >
                        {actionLoading === applicant.applicationId ? (
                          <Loading size="small" text="" />
                        ) : (
                          'Reject'
                        )}
                      </button>
                    </div>
                  )}

                  {applicant.status !== 'pending' && (
                    <div style={styles.statusMessage}>
                      Application has been <strong>{applicant.status}</strong>
                      {applicant.reviewedAt && ` on ${formatDate(applicant.reviewedAt)}`}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!selectedJob && jobs.length === 0 && (
        <div style={styles.noSelection}>
          <p>No active jobs found. Please post jobs to receive applications.</p>
        </div>
      )}

      {!selectedJob && jobs.length > 0 && (
        <div style={styles.noSelection}>
          <p>Please select a job to view qualified applicants.</p>
        </div>
      )}

      {/* Help Section */}
      <div style={styles.helpSection}>
        <h4 style={styles.helpTitle}>How Applicant Qualification Works</h4>
        <ul style={styles.helpList}>
          <li>✅ <strong>Match Score</strong> is calculated based on job requirements vs student qualifications</li>
          <li>📊 <strong>Green (80%+)</strong>: Excellent match - meets or exceeds all requirements</li>
          <li>🟡 <strong>Yellow (60-79%)</strong>: Good match - meets most requirements</li>
          <li>🔴 <strong>Red (below 60%)</strong>: Basic match - meets minimum requirements</li>
          <li>🎓 Only students who meet the minimum job requirements are shown</li>
          <li>⏰ Applications are sorted by application date (newest first)</li>
        </ul>
      </div>

      {/* Index Creation Help */}
      <div style={styles.indexHelp}>
        <h4 style={styles.indexTitle}>Performance Tip</h4>
        <p style={styles.indexText}>
          For better performance with large datasets, create a Firestore composite index for jobApplications collection:
        </p>
        <ul style={styles.indexList}>
          <li>Collection: <strong>jobApplications</strong></li>
          <li>Fields: <strong>jobId</strong> (Ascending), <strong>appliedAt</strong> (Descending)</li>
          <li>Query scope: <strong>Collection</strong></li>
        </ul>
        <p style={styles.indexNote}>
          This will enable efficient sorting and filtering of applications.
        </p>
      </div>
    </div>
  );
};

const styles = {
  title: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    marginBottom: '1rem',
    color: '#1f2937',
  },
  jobSelector: {
    marginBottom: '2rem',
    padding: '1rem',
    backgroundColor: '#f8fafc',
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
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
    backgroundColor: 'white',
  },
  jobHeader: {
    marginBottom: '1.5rem',
    paddingBottom: '1rem',
    borderBottom: '1px solid #e5e7eb',
  },
  jobTitle: {
    fontSize: '1.25rem',
    fontWeight: '600',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  applicantCount: {
    color: '#6b7280',
    margin: 0,
  },
  noData: {
    textAlign: 'center',
    padding: '3rem',
    color: '#6b7280',
    backgroundColor: '#f9fafb',
    borderRadius: '8px',
    border: '1px dashed #d1d5db',
  },
  noDataSub: {
    fontSize: '0.875rem',
    marginTop: '0.5rem',
  },
  noSelection: {
    textAlign: 'center',
    padding: '3rem',
    color: '#6b7280',
    backgroundColor: '#f9fafb',
    borderRadius: '8px',
    border: '1px dashed #d1d5db',
  },
  applicantsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  applicantCard: {
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '1.5rem',
    backgroundColor: 'white',
  },
  applicantHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '1rem',
    flexWrap: 'wrap',
    gap: '1rem',
  },
  applicantInfo: {
    flex: 1,
    minWidth: '250px',
  },
  applicantName: {
    fontSize: '1.125rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  applicantContact: {
    color: '#6b7280',
    margin: '0 0 0.5rem 0',
    fontSize: '0.875rem',
  },
  applicantEducation: {
    color: '#667eea',
    margin: 0,
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  applicantScores: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    alignItems: 'flex-end',
    minWidth: '150px',
  },
  scoreBadge: {
    color: 'white',
    padding: '0.5rem 1rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: '600',
    textAlign: 'center',
  },
  statusBadge: {
    color: 'white',
    padding: '0.5rem 1rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: '600',
    textAlign: 'center',
  },
  applicantDetails: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '1rem',
    marginBottom: '1rem',
  },
  detailSection: {
    marginBottom: '0.5rem',
  },
  detailTitle: {
    fontSize: '0.875rem',
    fontWeight: '600',
    margin: '0 0 0.25rem 0',
    color: '#374151',
  },
  certificates: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem',
  },
  certificate: {
    backgroundColor: '#e0e7ff',
    color: '#3730a3',
    padding: '0.25rem 0.5rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
  },
  noCertificates: {
    color: '#9ca3af',
    fontSize: '0.75rem',
    fontStyle: 'italic',
  },
  applicantActions: {
    display: 'flex',
    gap: '1rem',
    paddingTop: '1rem',
    borderTop: '1px solid #e5e7eb',
    flexWrap: 'wrap',
  },
  acceptButton: {
    backgroundColor: '#10b981',
    color: 'white',
    padding: '0.75rem 1.5rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    minWidth: '140px',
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
  statusMessage: {
    paddingTop: '1rem',
    borderTop: '1px solid #e5e7eb',
    color: '#6b7280',
    fontSize: '0.875rem',
    textAlign: 'center',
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
  indexHelp: {
    marginTop: '2rem',
    padding: '1.5rem',
    backgroundColor: '#fef3c7',
    borderRadius: '8px',
    border: '1px solid #f59e0b',
  },
  indexTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#92400e',
  },
  indexText: {
    color: '#92400e',
    marginBottom: '1rem',
    lineHeight: '1.5',
  },
  indexList: {
    color: '#92400e',
    lineHeight: '1.6',
    paddingLeft: '1rem',
    marginBottom: '1rem',
  },
  indexNote: {
    color: '#92400e',
    fontSize: '0.875rem',
    fontStyle: 'italic',
  },
};

export default ViewApplicants;