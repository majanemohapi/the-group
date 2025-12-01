import React, { useState, useEffect } from 'react';
import { studentAPI } from '../../services/api';
import { auth, db } from '../../firebase';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';
// Import the missing components
import ApplyCourses from './ApplyCourses';
import ViewApplications from './ViewApplications';
import JobPortal from './JobPortal';
import UploadTranscript from './UploadTranscript';
import StudentProfile from './StudentProfile';

const StudentDashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadDashboardData(currentUser.uid);
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const loadDashboardData = async (studentId) => {
    try {
      // Get student profile from Firestore - ONLY their own data
      const studentDoc = await getDoc(doc(db, 'students', studentId));
      const userDoc = await getDoc(doc(db, 'users', studentId));
      
      let studentProfile = {};
      let applicationsData = {};
      let jobsData = {};

      if (studentDoc.exists()) {
        studentProfile = studentDoc.data();
      }

      if (userDoc.exists()) {
        const userData = userDoc.data();
        studentProfile = { ...studentProfile, ...userData };
      }

      // Get applications data - ONLY for this student
      try {
        const applicationsQuery = query(
          collection(db, 'applications'),
          where('studentId', '==', studentId)
        );
        const applicationsSnapshot = await getDocs(applicationsQuery);
        const applications = applicationsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        applicationsData = {
          total: applications.length,
          pending: applications.filter(app => app.status === 'pending').length,
          admitted: applications.filter(app => app.status === 'approved').length
        };
      } catch (error) {
        console.log('No applications data found');
      }

      // Get eligible jobs - filtered for this student's qualifications
      try {
        // Only show jobs if student is graduate
        if (studentProfile.isGraduate) {
          const jobsQuery = query(
            collection(db, 'jobs'),
            where('status', '==', 'active')
          );
          const jobsSnapshot = await getDocs(jobsQuery);
          const jobs = jobsSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));

          // Filter jobs based on student qualifications (you can add more logic here)
          const eligibleJobs = jobs.filter(job => {
            // Add eligibility criteria based on student profile
            return true; // Temporary - add your logic
          });

          jobsData = {
            total: eligibleJobs.length
          };
        } else {
          jobsData = { total: 0 };
        }
      } catch (error) {
        console.log('No jobs data found');
      }

      const dashboardData = {
        totalApplications: applicationsData.total || 0,
        pendingApplications: applicationsData.pending || 0,
        admittedApplications: applicationsData.admitted || 0,
        eligibleJobs: jobsData.total || 0,
        studentProfile: studentProfile
      };

      setDashboardData(dashboardData);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      
      // Fallback data structure
      const fallbackData = {
        totalApplications: 0,
        pendingApplications: 0,
        admittedApplications: 0,
        eligibleJobs: 0,
        studentProfile: {
          fullName: user?.displayName || 'Student',
          email: user?.email || '',
          phone: '',
          highSchoolGrades: 0,
          isGraduate: false,
          createdAt: new Date()
        }
      };
      setDashboardData(fallbackData);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Loading text="Loading Student Dashboard..." />;
  }

  if (!user) {
    return (
      <div style={styles.container}>
        <div style={styles.error}>
          <h2>Please log in to access the student dashboard</h2>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Student Dashboard</h1>
        <p style={styles.subtitle}>Manage your course applications and career opportunities</p>
      </div>

      {/* Student Profile Summary */}
      {dashboardData && (
        <div style={styles.profileSummary}>
          <div style={styles.profileInfo}>
            <h3 style={styles.welcome}>Welcome, {dashboardData.studentProfile.fullName || 'Student'}!</h3>
            <div style={styles.profileStats}>
              {dashboardData.studentProfile.highSchoolGrades && (
                <span style={styles.profileStat}>
                  <strong>High School GPA:</strong> {dashboardData.studentProfile.highSchoolGrades}/4.0
                </span>
              )}
              <span style={styles.profileStat}>
                <strong>Status:</strong> {dashboardData.studentProfile.isGraduate ? 'Graduate' : 'Current Student'}
              </span>
              {dashboardData.studentProfile.certificates && (
                <span style={styles.profileStat}>
                  <strong>Certificates:</strong> {dashboardData.studentProfile.certificates.length}
                </span>
              )}
            </div>
          </div>
          {!dashboardData.studentProfile.isGraduate && (
            <div style={styles.graduationNotice}>
              🎓 Complete your studies to unlock job opportunities
            </div>
          )}
        </div>
      )}

      <div style={styles.tabs}>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'overview' && styles.activeTab)
          }}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'apply-courses' && styles.activeTab)
          }}
          onClick={() => setActiveTab('apply-courses')}
        >
          Apply for Courses
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'applications' && styles.activeTab)
          }}
          onClick={() => setActiveTab('applications')}
        >
          My Applications
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'jobs' && styles.activeTab)
          }}
          onClick={() => setActiveTab('jobs')}
          disabled={dashboardData && !dashboardData.studentProfile.isGraduate}
          title={dashboardData && !dashboardData.studentProfile.isGraduate ? "Complete your studies to access job opportunities" : ""}
        >
          Job Opportunities
          {dashboardData && !dashboardData.studentProfile.isGraduate && " 🔒"}
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'transcript' && styles.activeTab)
          }}
          onClick={() => setActiveTab('transcript')}
        >
          Upload Transcript
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'profile' && styles.activeTab)
          }}
          onClick={() => setActiveTab('profile')}
        >
          My Profile
        </button>
      </div>

      <div style={styles.content}>
        {activeTab === 'overview' && (
          <div>
            <h2 style={styles.sectionTitle}>Academic Overview</h2>
            {dashboardData && (
              <div style={styles.statsGrid}>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{dashboardData.totalApplications}</h3>
                  <p style={styles.statLabel}>Total Applications</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{dashboardData.pendingApplications}</h3>
                  <p style={styles.statLabel}>Pending Decisions</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{dashboardData.admittedApplications}</h3>
                  <p style={styles.statLabel}>Admissions Received</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{dashboardData.eligibleJobs}</h3>
                  <p style={styles.statLabel}>Eligible Jobs</p>
                </div>
              </div>
            )}

            <div style={styles.quickActions}>
              <h3 style={styles.sectionTitle}>Quick Actions</h3>
              <div style={styles.actionGrid}>
                <button 
                  style={styles.actionButton}
                  onClick={() => setActiveTab('apply-courses')}
                >
                  Apply for Courses
                </button>
                <button 
                  style={styles.actionButton}
                  onClick={() => setActiveTab('applications')}
                >
                  View My Applications
                </button>
                {dashboardData && dashboardData.studentProfile.isGraduate ? (
                  <button 
                    style={styles.actionButton}
                    onClick={() => setActiveTab('jobs')}
                  >
                    Browse Jobs
                  </button>
                ) : (
                  <button 
                    style={styles.actionButton}
                    onClick={() => setActiveTab('transcript')}
                  >
                    Upload Transcript
                  </button>
                )}
              </div>
            </div>

            {/* Notifications */}
            <div style={styles.notifications}>
              <h3 style={styles.sectionTitle}>Important Notices</h3>
              <div style={styles.noticeList}>
                {dashboardData && dashboardData.admittedApplications > 0 && (
                  <div style={styles.notice}>
                    🎉 You have been admitted to {dashboardData.admittedApplications} institution(s)!
                  </div>
                )}
                {dashboardData && !dashboardData.studentProfile.isGraduate && (
                  <div style={styles.notice}>
                    📚 Complete your studies and upload your transcript to access job opportunities
                  </div>
                )}
                <div style={styles.notice}>
                  ⏰ Check application deadlines regularly
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'apply-courses' && (
          <ApplyCourses 
            studentId={user.uid} 
            studentGrades={dashboardData?.studentProfile?.highSchoolGrades}
            onApplicationSubmit={() => loadDashboardData(user.uid)}
          />
        )}

        {activeTab === 'applications' && (
          <ViewApplications studentId={user.uid} />
        )}

        {activeTab === 'jobs' && (
          <JobPortal 
            studentId={user.uid} 
            isGraduate={dashboardData?.studentProfile?.isGraduate}
            studentProfile={dashboardData?.studentProfile}
          />
        )}

        {activeTab === 'transcript' && (
          <UploadTranscript 
            studentId={user.uid} 
            onTranscriptUpload={() => loadDashboardData(user.uid)}
          />
        )}

        {activeTab === 'profile' && (
          <StudentProfile 
            studentId={user.uid} 
            studentProfile={dashboardData?.studentProfile}
            onProfileUpdate={() => loadDashboardData(user.uid)}
          />
        )}
      </div>
    </div>
  );
};

const styles = {
  container: {
    padding: '2rem',
    minHeight: '100vh',
    backgroundColor: '#f8fafc',
  },
  header: {
    marginBottom: '2rem',
  },
  title: {
    fontSize: '2rem',
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: '0.5rem',
  },
  subtitle: {
    color: '#6b7280',
    fontSize: '1.125rem',
  },
  profileSummary: {
    backgroundColor: 'white',
    padding: '1.5rem',
    borderRadius: '8px',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
    marginBottom: '2rem',
    border: '1px solid #e5e7eb',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '1rem',
  },
  profileInfo: {
    flex: 1,
  },
  welcome: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  profileStats: {
    display: 'flex',
    gap: '2rem',
    flexWrap: 'wrap',
  },
  profileStat: {
    color: '#6b7280',
    fontSize: '0.875rem',
  },
  graduationNotice: {
    backgroundColor: '#f0f9ff',
    color: '#0369a1',
    padding: '0.75rem 1rem',
    borderRadius: '6px',
    border: '1px solid #e0f2fe',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  tabs: {
    display: 'flex',
    gap: '0.5rem',
    marginBottom: '2rem',
    borderBottom: '1px solid #e5e7eb',
    paddingBottom: '0.5rem',
    flexWrap: 'wrap',
  },
  tab: {
    padding: '0.75rem 1.5rem',
    border: 'none',
    backgroundColor: 'transparent',
    color: '#6b7280',
    cursor: 'pointer',
    borderRadius: '6px',
    fontSize: '0.875rem',
    fontWeight: '500',
    transition: 'all 0.2s',
  },
  activeTab: {
    backgroundColor: '#667eea',
    color: 'white',
  },
  content: {
    backgroundColor: 'white',
    borderRadius: '8px',
    padding: '2rem',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
    minHeight: '400px',
  },
  sectionTitle: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    marginBottom: '1.5rem',
    color: '#1f2937',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '1.5rem',
    marginBottom: '2rem',
  },
  statCard: {
    backgroundColor: '#f8fafc',
    padding: '1.5rem',
    borderRadius: '8px',
    textAlign: 'center',
    border: '1px solid #e5e7eb',
  },
  statNumber: {
    fontSize: '2rem',
    fontWeight: 'bold',
    color: '#667eea',
    margin: '0 0 0.5rem 0',
  },
  statLabel: {
    color: '#6b7280',
    margin: 0,
    fontSize: '0.875rem',
  },
  quickActions: {
    marginBottom: '2rem',
  },
  actionGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '1rem',
  },
  actionButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '1rem 1.5rem',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    transition: 'all 0.2s',
  },
  notifications: {
    backgroundColor: '#f0f9ff',
    padding: '1.5rem',
    borderRadius: '8px',
    border: '1px solid #e0f2fe',
  },
  noticeList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  notice: {
    color: '#0369a1',
    padding: '0.75rem',
    backgroundColor: 'white',
    borderRadius: '6px',
    borderLeft: '4px solid #0ea5e9',
  },
  error: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '50vh',
    color: '#ef4444',
    fontSize: '1.125rem',
  },
};

export default StudentDashboard;