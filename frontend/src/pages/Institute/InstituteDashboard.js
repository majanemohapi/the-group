import React, { useState, useEffect } from 'react';
import { instituteAPI } from '../../services/api';
import { auth, db } from '../../firebase';
import { doc, getDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';
// Import the missing components
import ManageCourses from './ManageCourses';
import ViewApplications from './ViewApplications';
import PublishAdmissions from './PublishAdmissions';
import InstituteProfile from './InstituteProfile';

const InstituteDashboard = () => {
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

  const loadDashboardData = async (instituteId) => {
    try {
      // Get institute profile from Firestore - ONLY their own data
      const instituteDoc = await getDoc(doc(db, 'institutes', instituteId));
      const userDoc = await getDoc(doc(db, 'users', instituteId));
      
      let instituteProfile = {};
      let coursesData = {};
      let applicationsData = {};

      if (instituteDoc.exists()) {
        instituteProfile = instituteDoc.data();
      }

      if (userDoc.exists()) {
        const userData = userDoc.data();
        instituteProfile = { ...instituteProfile, ...userData };
      }

      // Get courses data for this institute ONLY
      const coursesQuery = query(
        collection(db, 'courses'),
        where('institutionId', '==', instituteId)
      );
      
      const coursesSnapshot = await getDocs(coursesQuery);
      const coursesList = coursesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Calculate course statistics
      const totalCourses = coursesList.length;

      // Get applications data - ONLY for this institute's courses
      let totalApplications = 0;
      let pendingApplications = 0;

      // For each course of this institute, count applications
      for (const course of coursesList) {
        const applicationsQuery = query(
          collection(db, 'applications'),
          where('courseId', '==', course.id)
        );
        const applicationsSnapshot = await getDocs(applicationsQuery);
        const courseApplications = applicationsSnapshot.size;
        
        totalApplications += courseApplications;
        
        // Count pending applications for this institute's courses only
        const pendingQuery = query(
          collection(db, 'applications'),
          where('courseId', '==', course.id),
          where('status', '==', 'pending')
        );
        const pendingSnapshot = await getDocs(pendingQuery);
        pendingApplications += pendingSnapshot.size;
      }

      // Get faculties count - ONLY for this institute
      const totalFaculties = new Set(coursesList.map(course => course.faculty || course.department)).size;

      const dashboardData = {
        totalCourses: totalCourses,
        totalApplications: totalApplications,
        totalFaculties: totalFaculties || 1, // Default to 1 if no faculties found
        pendingApplications: pendingApplications,
        instituteProfile: instituteProfile
      };

      setDashboardData(dashboardData);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      
      // Fallback data structure
      const fallbackData = {
        totalCourses: 0,
        totalApplications: 0,
        totalFaculties: 0,
        pendingApplications: 0,
        instituteProfile: {
          institutionName: user?.displayName || 'Institute',
          email: user?.email || '',
          phone: '',
          location: '',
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
    return <Loading text="Loading Institute Dashboard..." />;
  }

  if (!user) {
    return (
      <div style={styles.container}>
        <div style={styles.error}>
          <h2>Please log in to access the institute dashboard</h2>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Institute Dashboard</h1>
        <p style={styles.subtitle}>Manage courses, applications, and admissions</p>
      </div>

      {/* Institute Profile Summary */}
      {dashboardData && (
        <div style={styles.profileSummary}>
          <div style={styles.profileInfo}>
            <h3 style={styles.welcome}>
              Welcome, {dashboardData.instituteProfile.institutionName || dashboardData.instituteProfile.fullName || 'Institute'}!
            </h3>
            <div style={styles.profileStats}>
              {dashboardData.instituteProfile.location && (
                <span style={styles.profileStat}>
                  <strong>Location:</strong> {dashboardData.instituteProfile.location}
                </span>
              )}
              <span style={styles.profileStat}>
                <strong>Email:</strong> {dashboardData.instituteProfile.email}
              </span>
              {dashboardData.instituteProfile.phone && (
                <span style={styles.profileStat}>
                  <strong>Phone:</strong> {dashboardData.instituteProfile.phone}
                </span>
              )}
            </div>
          </div>
          {dashboardData.totalCourses === 0 && (
            <div style={styles.setupNotice}>
              🎓 Get started by creating your first course offering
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
            ...(activeTab === 'courses' && styles.activeTab)
          }}
          onClick={() => setActiveTab('courses')}
        >
          Manage Courses
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'applications' && styles.activeTab)
          }}
          onClick={() => setActiveTab('applications')}
        >
          View Applications
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'admissions' && styles.activeTab)
          }}
          onClick={() => setActiveTab('admissions')}
        >
          Publish Admissions
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'profile' && styles.activeTab)
          }}
          onClick={() => setActiveTab('profile')}
        >
          Institute Profile
        </button>
      </div>

      <div style={styles.content}>
        {activeTab === 'overview' && (
          <div>
            <h2 style={styles.sectionTitle}>Institute Overview</h2>
            {dashboardData && (
              <div style={styles.statsGrid}>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{dashboardData.totalCourses}</h3>
                  <p style={styles.statLabel}>Total Courses</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{dashboardData.totalApplications}</h3>
                  <p style={styles.statLabel}>Total Applications</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{dashboardData.totalFaculties}</h3>
                  <p style={styles.statLabel}>Faculties/Departments</p>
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
                  onClick={() => setActiveTab('courses')}
                >
                  Manage Courses
                </button>
                <button 
                  style={styles.actionButton}
                  onClick={() => setActiveTab('applications')}
                >
                  Review Applications
                </button>
                <button 
                  style={styles.actionButton}
                  onClick={() => setActiveTab('admissions')}
                >
                  Publish Admissions
                </button>
              </div>
            </div>

            {/* Activity Summary */}
            <div style={styles.notifications}>
              <h3 style={styles.sectionTitle}>Activity Summary</h3>
              <div style={styles.noticeList}>
                {dashboardData && dashboardData.totalCourses === 0 && (
                  <div style={styles.notice}>
                    📚 You haven't created any courses yet. Start by adding your first course offering.
                  </div>
                )}
                {dashboardData && dashboardData.pendingApplications > 0 && (
                  <div style={styles.notice}>
                    📋 You have {dashboardData.pendingApplications} course applications waiting for review.
                  </div>
                )}
                {dashboardData && dashboardData.totalApplications > 0 && (
                  <div style={styles.notice}>
                    ✅ You've received {dashboardData.totalApplications} total applications across all courses.
                  </div>
                )}
                {dashboardData && dashboardData.totalCourses > 0 && (
                  <div style={styles.notice}>
                    🎯 You have {dashboardData.totalCourses} active course offerings.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'courses' && (
          <ManageCourses 
            instituteId={user.uid} 
            onCoursesUpdate={() => loadDashboardData(user.uid)}
          />
        )}

        {activeTab === 'applications' && (
          <ViewApplications instituteId={user.uid} />
        )}

        {activeTab === 'admissions' && (
          <PublishAdmissions 
            instituteId={user.uid}
            onAdmissionsUpdate={() => loadDashboardData(user.uid)}
          />
        )}

        {activeTab === 'profile' && (
          <InstituteProfile 
            instituteId={user.uid} 
            instituteProfile={dashboardData?.instituteProfile}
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

export default InstituteDashboard;