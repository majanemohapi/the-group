import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  doc, 
  setDoc,
  Timestamp 
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../../firebase'; // Fixed import path
import Loading from '../../components/ui/Loading';

const JobPortal = ({ studentId, isGraduate, studentProfile }) => {
  const [jobs, setJobs] = useState([]);
  const [filteredJobs, setFilteredJobs] = useState([]);
  const [appliedJobs, setAppliedJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(null);
  const [user, setUser] = useState(null);
  const [filters, setFilters] = useState({
    industry: 'all',
    experience: 'all',
    location: 'all'
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        if (isGraduate) {
          loadData(currentUser.uid);
        }
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [isGraduate]);

  useEffect(() => {
    filterJobs();
  }, [jobs, filters, appliedJobs]);

  const loadData = async (currentStudentId) => {
    try {
      setLoading(true);
      
      // Load jobs from Firestore
      const jobsQuery = query(
        collection(db, 'jobs'),
        where('status', '==', 'active')
        // Removed orderBy to avoid index requirement, we'll sort locally
      );
      
      const jobsSnapshot = await getDocs(jobsQuery);
      const jobsData = jobsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        // Ensure all fields have proper defaults
        title: doc.data().title || '',
        company: doc.data().company || 'Unknown Company',
        description: doc.data().description || '',
        location: doc.data().location || 'Not specified',
        salary: doc.data().salary || 0,
        minGPA: doc.data().minGPA || 0,
        minExperience: doc.data().minExperience || 0,
        requiredCertificates: doc.data().requiredCertificates || [],
        requirements: doc.data().requirements || [],
        industry: doc.data().industry || 'General',
        jobType: doc.data().jobType || 'Full-time',
        createdAt: doc.data().createdAt || Timestamp.now(),
        applicationDeadline: doc.data().applicationDeadline || null
      }));

      // Sort locally by creation date (newest first)
      jobsData.sort((a, b) => {
        const dateA = a.createdAt?.toDate?.() || new Date(a.createdAt || 0);
        const dateB = b.createdAt?.toDate?.() || new Date(b.createdAt || 0);
        return dateB - dateA;
      });

      // Load student's applied jobs
      const applicationsQuery = query(
        collection(db, 'jobApplications'),
        where('studentId', '==', currentStudentId)
      );
      
      const applicationsSnapshot = await getDocs(applicationsQuery);
      const appliedJobIds = applicationsSnapshot.docs.map(doc => doc.data().jobId);

      setJobs(jobsData);
      setAppliedJobs(appliedJobIds);
    } catch (error) {
      console.error('Error loading jobs:', error);
      alert('Failed to load job opportunities');
    } finally {
      setLoading(false);
    }
  };

  const filterJobs = () => {
    let filtered = jobs.filter(job => {
      // Check if student meets job requirements
      if (!isJobEligible(job)) {
        return false;
      }

      // Check if already applied
      if (appliedJobs.includes(job.id)) {
        return false;
      }

      // Check if job is still active and not expired
      if (job.applicationDeadline) {
        const deadline = job.applicationDeadline.toDate ? 
          job.applicationDeadline.toDate() : 
          new Date(job.applicationDeadline);
        if (deadline < new Date()) {
          return false;
        }
      }

      // Apply filters
      if (filters.industry !== 'all' && job.industry !== filters.industry) {
        return false;
      }

      if (filters.location !== 'all') {
        if (filters.location === 'Remote' && !job.location.toLowerCase().includes('remote')) {
          return false;
        }
        if (filters.location !== 'Remote' && job.location !== filters.location) {
          return false;
        }
      }

      if (filters.experience !== 'all') {
        const expLevel = filters.experience;
        const jobExp = job.minExperience || 0;
        
        if (expLevel === 'entry' && jobExp > 0) return false;
        if (expLevel === 'mid' && (jobExp < 1 || jobExp > 3)) return false;
        if (expLevel === 'senior' && jobExp < 3) return false;
      }

      return true;
    });

    setFilteredJobs(filtered);
  };

  const isJobEligible = (job) => {
    // Check GPA requirement
    if (job.minGPA && studentProfile.highSchoolGrades < job.minGPA) {
      return false;
    }

    // Check experience requirement
    if (job.minExperience && (studentProfile.workExperience || 0) < job.minExperience) {
      return false;
    }

    // Check certificate requirements
    if (job.requiredCertificates && job.requiredCertificates.length > 0) {
      const studentCerts = studentProfile.certificates || [];
      const hasRequiredCerts = job.requiredCertificates.every(cert => 
        studentCerts.includes(cert)
      );
      if (!hasRequiredCerts) {
        return false;
      }
    }

    return true;
  };

  const getEligibilityStatus = (job) => {
    const issues = [];

    if (job.minGPA && studentProfile.highSchoolGrades < job.minGPA) {
      issues.push(`Minimum GPA ${job.minGPA} required (Your GPA: ${studentProfile.highSchoolGrades})`);
    }

    if (job.minExperience && (studentProfile.workExperience || 0) < job.minExperience) {
      issues.push(`${job.minExperience} years experience required (Your experience: ${studentProfile.workExperience || 0} years)`);
    }

    if (job.requiredCertificates && job.requiredCertificates.length > 0) {
      const studentCerts = studentProfile.certificates || [];
      const missingCerts = job.requiredCertificates.filter(cert => 
        !studentCerts.includes(cert)
      );
      if (missingCerts.length > 0) {
        issues.push(`Missing certificates: ${missingCerts.join(', ')}`);
      }
    }

    return {
      eligible: issues.length === 0,
      issues: issues
    };
  };

  const handleApply = async (job) => {
    if (!user) {
      alert('Please log in to apply for jobs');
      return;
    }

    setApplying(job.id);

    try {
      // Create application document
      const applicationId = `${user.uid}_${job.id}_${Date.now()}`;
      
      await setDoc(doc(db, 'jobApplications', applicationId), {
        studentId: user.uid,
        jobId: job.id,
        companyId: job.companyId,
        jobTitle: job.title,
        companyName: job.company,
        studentName: studentProfile.fullName || 'Unknown Student',
        studentEmail: studentProfile.email || '',
        appliedAt: Timestamp.now(),
        status: 'pending',
        qualifications: {
          gpa: studentProfile.highSchoolGrades,
          experience: studentProfile.workExperience || 0,
          certificates: studentProfile.certificates || []
        }
      });

      // Update local state
      setAppliedJobs(prev => [...prev, job.id]);
      
      alert(`Application submitted successfully for ${job.title} at ${job.company}`);
    } catch (error) {
      console.error('Error applying for job:', error);
      alert('Failed to submit application. Please try again.');
    } finally {
      setApplying(null);
    }
  };

  const getIndustries = () => {
    const industries = [...new Set(jobs.map(job => job.industry).filter(Boolean))];
    return industries.sort();
  };

  const getLocations = () => {
    const locations = [...new Set(jobs.map(job => job.location).filter(Boolean))];
    
    // Add Remote as a separate location option
    const remoteLocations = locations.filter(loc => 
      loc.toLowerCase().includes('remote')
    );
    const otherLocations = locations.filter(loc => 
      !loc.toLowerCase().includes('remote')
    );
    
    return [
      ...otherLocations.sort(),
      ...(remoteLocations.length > 0 ? ['Remote'] : [])
    ];
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'No deadline';
    
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      return date.toLocaleDateString();
    } catch (error) {
      return 'Invalid date';
    }
  };

  if (!isGraduate) {
    return (
      <div style={styles.notGraduate}>
        <h2 style={styles.title}>Job Opportunities 🔒</h2>
        <div style={styles.lockedMessage}>
          <h3 style={styles.lockedTitle}>Complete Your Studies to Unlock Job Opportunities</h3>
          <p style={styles.lockedText}>
            The job portal is only available for graduates. Please complete your studies and upload your transcript to access career opportunities.
          </p>
          <div style={styles.requirements}>
            <h4 style={styles.requirementsTitle}>To access job opportunities:</h4>
            <ul style={styles.requirementsList}>
              <li>✅ Complete your academic program</li>
              <li>📚 Upload your official transcript</li>
              <li>🎓 Update your student status to "Graduate"</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return <Loading text="Loading job opportunities..." />;
  }

  return (
    <div>
      <h2 style={styles.title}>Job Opportunities</h2>
      
      {/* Student Profile Summary */}
      <div style={styles.profileSummary}>
        <p><strong>Your Profile:</strong> GPA: {studentProfile.highSchoolGrades}/4.0 | 
        Experience: {studentProfile.workExperience || 0} years | 
        Certificates: {studentProfile.certificates?.length || 0}</p>
        <p style={styles.infoNote}>
          Only jobs that match your qualifications are shown. The system automatically filters opportunities based on your profile.
        </p>
      </div>

      {/* Filters */}
      <div style={styles.filters}>
        <div style={styles.filterGroup}>
          <label style={styles.filterLabel}>Industry:</label>
          <select
            value={filters.industry}
            onChange={(e) => setFilters(prev => ({ ...prev, industry: e.target.value }))}
            style={styles.filterSelect}
          >
            <option value="all">All Industries</option>
            {getIndustries().map(industry => (
              <option key={industry} value={industry}>{industry}</option>
            ))}
          </select>
        </div>

        <div style={styles.filterGroup}>
          <label style={styles.filterLabel}>Experience Level:</label>
          <select
            value={filters.experience}
            onChange={(e) => setFilters(prev => ({ ...prev, experience: e.target.value }))}
            style={styles.filterSelect}
          >
            <option value="all">All Levels</option>
            <option value="entry">Entry Level (0-1 years)</option>
            <option value="mid">Mid Level (1-3 years)</option>
            <option value="senior">Senior Level (3+ years)</option>
          </select>
        </div>

        <div style={styles.filterGroup}>
          <label style={styles.filterLabel}>Location:</label>
          <select
            value={filters.location}
            onChange={(e) => setFilters(prev => ({ ...prev, location: e.target.value }))}
            style={styles.filterSelect}
          >
            <option value="all">All Locations</option>
            {getLocations().map(location => (
              <option key={location} value={location}>{location}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Jobs List */}
      <div style={styles.jobsSection}>
        <h3 style={styles.sectionTitle}>
          Matching Jobs ({filteredJobs.length})
          {filteredJobs.length === 0 && ' - No matching jobs found'}
        </h3>

        <div style={styles.jobsGrid}>
          {filteredJobs.map(job => {
            const eligibility = getEligibilityStatus(job);
            const hasApplied = appliedJobs.includes(job.id);
            
            return (
              <div key={job.id} style={styles.jobCard}>
                <div style={styles.jobHeader}>
                  <div>
                    <h4 style={styles.jobTitle}>{job.title}</h4>
                    <p style={styles.company}>{job.company}</p>
                  </div>
                  <div style={styles.jobMeta}>
                    <span style={styles.salary}>LSL {job.salary?.toLocaleString()}</span>
                    <span style={styles.location}>{job.location}</span>
                  </div>
                </div>

                <p style={styles.jobDescription}>{job.description}</p>

                <div style={styles.requirements}>
                  <div style={styles.requirementSection}>
                    <strong>Requirements:</strong>
                    <ul style={styles.requirementsList}>
                      {job.requirements.map((req, index) => (
                        <li key={index}>{req}</li>
                      ))}
                    </ul>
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

                  <div style={styles.requirementSection}>
                    <strong>Minimum Qualifications:</strong>
                    <div style={styles.qualifications}>
                      {job.minGPA && (
                        <span style={styles.qualification}>GPA: {job.minGPA}+</span>
                      )}
                      {job.minExperience > 0 && (
                        <span style={styles.qualification}>
                          Experience: {job.minExperience} years
                        </span>
                      )}
                      <span style={styles.qualification}>
                        {job.jobType || 'Full-time'}
                      </span>
                    </div>
                  </div>
                </div>

                <div style={styles.eligibilityStatus}>
                  {eligibility.eligible ? (
                    <div style={styles.eligible}>
                      ✅ You meet all requirements for this position
                    </div>
                  ) : (
                    <div style={styles.notEligible}>
                      ❌ You don't meet some requirements:
                      <ul style={styles.issuesList}>
                        {eligibility.issues.map((issue, index) => (
                          <li key={index}>{issue}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {eligibility.eligible && !hasApplied && (
                  <button
                    style={styles.applyButton}
                    onClick={() => handleApply(job)}
                    disabled={applying === job.id}
                  >
                    {applying === job.id ? (
                      <Loading size="small" text="Applying..." />
                    ) : (
                      'Apply Now'
                    )}
                  </button>
                )}

                {hasApplied && (
                  <div style={styles.appliedStatus}>
                    ✅ Application Submitted
                  </div>
                )}

                <div style={styles.jobFooter}>
                  <span style={styles.deadline}>
                    {job.applicationDeadline ? 
                      `Apply by: ${formatDate(job.applicationDeadline)}` : 
                      'No deadline'
                    }
                  </span>
                  <span style={styles.industry}>{job.industry}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Applied Jobs Section */}
      {appliedJobs.length > 0 && (
        <div style={styles.appliedSection}>
          <h3 style={styles.sectionTitle}>Jobs You've Applied To ({appliedJobs.length})</h3>
          <div style={styles.appliedJobs}>
            {jobs
              .filter(job => appliedJobs.includes(job.id))
              .map(job => (
                <div key={job.id} style={styles.appliedJobCard}>
                  <h4 style={styles.jobTitle}>{job.title} - {job.company}</h4>
                  <p style={styles.appliedStatus}>Application Submitted</p>
                  <p style={styles.appliedDate}>
                    Applied recently
                  </p>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Job Search Tips */}
      <div style={styles.tipsSection}>
        <h3 style={styles.tipsTitle}>Job Search Tips</h3>
        <div style={styles.tipsGrid}>
          <div style={styles.tip}>
            <strong>📚 Improve Your Qualifications</strong>
            <p>Consider additional certificates or courses to qualify for more opportunities</p>
          </div>
          <div style={styles.tip}>
            <strong>💼 Gain Experience</strong>
            <p>Internships and volunteer work can help you meet experience requirements</p>
          </div>
          <div style={styles.tip}>
            <strong>📝 Tailor Your Applications</strong>
            <p>Customize your application for each job to increase your chances</p>
          </div>
          <div style={styles.tip}>
            <strong>⏰ Apply Early</strong>
            <p>Submit applications well before deadlines for better consideration</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Styles object (same as before)
const styles = {
  notGraduate: {
    textAlign: 'center',
    padding: '2rem',
  },
  title: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    marginBottom: '1rem',
    color: '#1f2937',
  },
  lockedMessage: {
    backgroundColor: '#fef3c7',
    padding: '2rem',
    borderRadius: '8px',
    border: '2px solid #f59e0b',
    maxWidth: '600px',
    margin: '0 auto',
  },
  lockedTitle: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    color: '#92400e',
    marginBottom: '1rem',
  },
  lockedText: {
    color: '#92400e',
    marginBottom: '1.5rem',
    lineHeight: '1.6',
  },
  requirements: {
    textAlign: 'left',
  },
  requirementsTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#92400e',
  },
  requirementsList: {
    color: '#92400e',
    lineHeight: '1.6',
  },
  profileSummary: {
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
    minWidth: '150px',
  },
  jobsSection: {
    marginBottom: '2rem',
  },
  sectionTitle: {
    fontSize: '1.25rem',
    fontWeight: '600',
    marginBottom: '1.5rem',
    color: '#1f2937',
  },
  jobsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(450px, 1fr))',
    gap: '1.5rem',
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
  jobTitle: {
    fontSize: '1.125rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  company: {
    color: '#667eea',
    fontWeight: '500',
    margin: 0,
  },
  jobMeta: {
    textAlign: 'right',
  },
  salary: {
    display: 'block',
    color: '#059669',
    fontWeight: '600',
    fontSize: '1.125rem',
    marginBottom: '0.25rem',
  },
  location: {
    color: '#6b7280',
    fontSize: '0.875rem',
  },
  jobDescription: {
    color: '#6b7280',
    marginBottom: '1rem',
    lineHeight: '1.5',
  },
  requirements: {
    marginBottom: '1rem',
  },
  requirementSection: {
    marginBottom: '1rem',
  },
  requirementsList: {
    margin: '0.5rem 0 0 1rem',
    color: '#4b5563',
  },
  certificates: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem',
    marginTop: '0.5rem',
  },
  certificate: {
    backgroundColor: '#e0e7ff',
    color: '#3730a3',
    padding: '0.25rem 0.5rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
  },
  qualifications: {
    display: 'flex',
    gap: '1rem',
    flexWrap: 'wrap',
    marginTop: '0.5rem',
  },
  qualification: {
    backgroundColor: '#f3f4f6',
    color: '#374151',
    padding: '0.25rem 0.75rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
  },
  eligibilityStatus: {
    marginBottom: '1rem',
  },
  eligible: {
    color: '#059669',
    backgroundColor: '#d1fae5',
    padding: '0.75rem',
    borderRadius: '6px',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  notEligible: {
    color: '#dc2626',
    backgroundColor: '#fef2f2',
    padding: '0.75rem',
    borderRadius: '6px',
    fontSize: '0.875rem',
  },
  issuesList: {
    margin: '0.5rem 0 0 1rem',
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
    marginBottom: '1rem',
  },
  appliedStatus: {
    backgroundColor: '#d1fae5',
    color: '#059669',
    padding: '0.75rem',
    borderRadius: '6px',
    textAlign: 'center',
    fontSize: '0.875rem',
    fontWeight: '500',
    marginBottom: '1rem',
  },
  jobFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '1rem',
    borderTop: '1px solid #e5e7eb',
  },
  deadline: {
    color: '#6b7280',
    fontSize: '0.875rem',
  },
  industry: {
    color: '#667eea',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  appliedSection: {
    marginBottom: '2rem',
  },
  appliedJobs: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
    gap: '1rem',
  },
  appliedJobCard: {
    border: '1px solid #e5e7eb',
    borderRadius: '6px',
    padding: '1rem',
    backgroundColor: '#f9fafb',
  },
  appliedDate: {
    color: '#6b7280',
    fontSize: '0.875rem',
    margin: '0.25rem 0 0 0',
  },
  tipsSection: {
    backgroundColor: '#f0f9ff',
    padding: '1.5rem',
    borderRadius: '8px',
    border: '1px solid #e0f2fe',
  },
  tipsTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#0369a1',
  },
  tipsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '1.5rem',
  },
  tip: {
    backgroundColor: 'white',
    padding: '1rem',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
  },
};

export default JobPortal;