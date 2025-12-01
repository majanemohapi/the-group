import React, { useState, useEffect } from 'react';
import { companyAPI } from '../../services/api';
import { auth, db } from '../../firebase';
import { doc, getDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';
// Import the missing components
import PostJobs from './PostJobs';
import ViewJobs from './ViewJobs';
import ViewApplicants from './ViewApplicants';
import CompanyProfile from './CompanyProfile';

const CompanyDashboard = () => {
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

  const loadDashboardData = async (companyId) => {
    try {
      // Get company profile from Firestore - ONLY their own data
      const companyDoc = await getDoc(doc(db, 'companies', companyId));
      const userDoc = await getDoc(doc(db, 'users', companyId));
      
      let companyProfile = {};
      let jobsData = {};
      let applicationsData = {};

      if (companyDoc.exists()) {
        companyProfile = companyDoc.data();
      }

      if (userDoc.exists()) {
        const userData = userDoc.data();
        companyProfile = { ...companyProfile, ...userData };
      }

      // Get jobs data for this company ONLY
      const jobsQuery = query(
        collection(db, 'jobs'),
        where('companyId', '==', companyId)
      );
      
      const jobsSnapshot = await getDocs(jobsQuery);
      const jobsList = jobsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Calculate job statistics
      const totalJobs = jobsList.length;
      const activeJobs = jobsList.filter(job => job.status === 'active').length;

      // Get applications data - ONLY for this company's jobs
      let totalApplications = 0;
      let pendingApplications = 0;

      // For each job of this company, count applications
      for (const job of jobsList) {
        const applicationsQuery = query(
          collection(db, 'applications'),
          where('jobId', '==', job.id)
        );
        const applicationsSnapshot = await getDocs(applicationsQuery);
        const jobApplications = applicationsSnapshot.size;
        
        totalApplications += jobApplications;
        
        // Count pending applications for this company's jobs only
        const pendingQuery = query(
          collection(db, 'applications'),
          where('jobId', '==', job.id),
          where('status', '==', 'pending')
        );
        const pendingSnapshot = await getDocs(pendingQuery);
        pendingApplications += pendingSnapshot.size;
      }

      const dashboardData = {
        totalJobs: totalJobs,
        activeJobs: activeJobs,
        totalApplications: totalApplications,
        pendingApplications: pendingApplications,
        companyProfile: companyProfile
      };

      setDashboardData(dashboardData);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      
      // Fallback data structure
      const fallbackData = {
        totalJobs: 0,
        activeJobs: 0,
        totalApplications: 0,
        pendingApplications: 0,
        companyProfile: {
          companyName: user?.displayName || 'Company',
          email: user?.email || '',
          phone: '',
          industry: '',
          description: '',
          createdAt: new Date()
        }
      };
      setDashboardData(fallbackData);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <Loading text="Loading Company Dashboard..." />;
  }

  if (!user) {
    return (
      <div style={styles.container}>
        <div style={styles.error}>
          <h2>Please log in to access the company dashboard</h2>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Company Dashboard</h1>
        <p style={styles.subtitle}>Manage job postings and view qualified applicants</p>
      </div>

      {/* Company Profile Summary */}
      {dashboardData && (
        <div style={styles.profileSummary}>
          <div style={styles.profileInfo}>
            <h3 style={styles.welcome}>
              Welcome, {dashboardData.companyProfile.companyName || dashboardData.companyProfile.fullName || 'Company'}!
            </h3>
            <div style={styles.profileStats}>
              {dashboardData.companyProfile.industry && (
                <span style={styles.profileStat}>
                  <strong>Industry:</strong> {dashboardData.companyProfile.industry}
                </span>
              )}
              <span style={styles.profileStat}>
                <strong>Email:</strong> {dashboardData.companyProfile.email}
              </span>
              {dashboardData.companyProfile.phone && (
                <span style={styles.profileStat}>
                  <strong>Phone:</strong> {dashboardData.companyProfile.phone}
                </span>
              )}
            </div>
          </div>
          {dashboardData.totalJobs === 0 && (
            <div style={styles.setupNotice}>
              🚀 Get started by posting your first job opening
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
            ...(activeTab === 'post-job' && styles.activeTab)
          }}
          onClick={() => setActiveTab('post-job')}
        >
          Post New Job
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'jobs' && styles.activeTab)
          }}
          onClick={() => setActiveTab('jobs')}
        >
          My Jobs
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'applicants' && styles.activeTab)
          }}
          onClick={() => setActiveTab('applicants')}
        >
          View Applicants
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'profile' && styles.activeTab)
          }}
          onClick={() => setActiveTab('profile')}
        >
          Company Profile
        </button>
      </div>

      <div style={styles.content}>
        {activeTab === 'overview' && (
          <div>
            <h2 style={styles.sectionTitle}>Company Overview</h2>
            {dashboardData && (
              <div style={styles.statsGrid}>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{dashboardData.totalJobs}</h3>
                  <p style={styles.statLabel}>Total Jobs Posted</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{dashboardData.activeJobs}</h3>
                  <p style={styles.statLabel}>Active Jobs</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{dashboardData.totalApplications}</h3>
                  <p style={styles.statLabel}>Total Applications</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{dashboardData.pendingApplications}</h3>
                  <p style={styles.statLabel}>Pending Review</p>
                </div>
              </div>
            )}

            <div style={styles.quickActions}>
              <h3 style={styles.sectionTitle}>Quick Actions</h3>
              <div style={styles.actionGrid}>
                <button 
                  style={styles.actionButton}
                  onClick={() => setActiveTab('post-job')}
                >
                  Post New Job
                </button>
                <button 
                  style={styles.actionButton}
                  onClick={() => setActiveTab('jobs')}
                >
                  View My Jobs
                </button>
                <button 
                  style={styles.actionButton}
                  onClick={() => setActiveTab('applicants')}
                >
                  Review Applicants
                </button>
              </div>
            </div>

            {/* Notifications */}
            <div style={styles.notifications}>
              <h3 style={styles.sectionTitle}>Activity Summary</h3>
              <div style={styles.noticeList}>
                {dashboardData && dashboardData.totalJobs === 0 && (
                  <div style={styles.notice}>
                    📝 You haven't posted any jobs yet. Start by posting your first job opening.
                  </div>
                )}
                {dashboardData && dashboardData.pendingApplications > 0 && (
                  <div style={styles.notice}>
                    👥 You have {dashboardData.pendingApplications} applications waiting for review.
                  </div>
                )}
                {dashboardData && dashboardData.activeJobs > 0 && (
                  <div style={styles.notice}>
                    ✅ You have {dashboardData.activeJobs} active job postings.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'post-job' && (
          <PostJobs companyId={user.uid} onJobPosted={() => loadDashboardData(user.uid)} />
        )}

        {activeTab === 'jobs' && (
          <ViewJobs companyId={user.uid} />
        )}

        {activeTab === 'applicants' && (
          <ViewApplicants companyId={user.uid} />
        )}

        {activeTab === 'profile' && (
          <CompanyProfile 
            companyId={user.uid} 
            companyProfile={dashboardData?.companyProfile}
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
  setupNotice: {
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
    marginTop: '2rem',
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
    marginTop: '2rem',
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

export default CompanyDashboard;