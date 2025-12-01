import React, { useState, useEffect } from 'react';
import { adminAPI } from '../../services/api';
import { auth, db } from '../../firebase';
import { collection, getDocs, query, where, doc, updateDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';
// Import the missing components
import ManageInstitutions from './ManageInstitutions';
import ManageCompanies from './ManageCompanies';

const AdminDashboard = () => {
  const [reports, setReports] = useState(null);
  const [pendingApprovals, setPendingApprovals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadDashboardData();
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      
      // Get platform statistics from Firestore
      const [
        studentsSnapshot,
        institutionsSnapshot,
        companiesSnapshot,
        applicationsSnapshot,
        jobsSnapshot,
        pendingInstitutesSnapshot,
        pendingCompaniesSnapshot
      ] = await Promise.all([
        getDocs(collection(db, 'students')),
        getDocs(collection(db, 'institutes')),
        getDocs(collection(db, 'companies')),
        getDocs(collection(db, 'applications')),
        getDocs(collection(db, 'jobs')),
        getDocs(query(collection(db, 'institutes'), where('status', '==', 'pending'))),
        getDocs(query(collection(db, 'companies'), where('status', '==', 'pending')))
      ]);

      // Calculate statistics
      const platformReports = {
        totalStudents: studentsSnapshot.size,
        totalInstitutions: institutionsSnapshot.size,
        totalCompanies: companiesSnapshot.size,
        totalApplications: applicationsSnapshot.size,
        totalJobs: jobsSnapshot.size
      };

      // Get pending approvals
      const pendingApprovalsData = {
        pendingInstitutes: pendingInstitutesSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })),
        pendingCompanies: pendingCompaniesSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
      };

      setReports(platformReports);
      setPendingApprovals(pendingApprovalsData);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      
      // Fallback data structure
      const fallbackReports = {
        totalStudents: 0,
        totalInstitutions: 0,
        totalCompanies: 0,
        totalApplications: 0,
        totalJobs: 0
      };
      
      const fallbackApprovals = {
        pendingInstitutes: [],
        pendingCompanies: []
      };
      
      setReports(fallbackReports);
      setPendingApprovals(fallbackApprovals);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveUser = async (userId, type, status) => {
    try {
      const collectionName = type === 'institute' ? 'institutes' : 'companies';
      const userRef = doc(db, collectionName, userId);
      
      await updateDoc(userRef, {
        status: status,
        reviewedAt: new Date(),
        reviewedBy: user.uid
      });

      // Also update the user document if it exists
      try {
        const userDocRef = doc(db, 'users', userId);
        await updateDoc(userDocRef, {
          status: status,
          reviewedAt: new Date()
        });
      } catch (error) {
        console.log('User document not found or already updated');
      }

      alert(`${type.charAt(0).toUpperCase() + type.slice(1)} ${status} successfully`);
      loadDashboardData(); // Refresh data
    } catch (error) {
      console.error(`Failed to ${status} ${type}:`, error);
      alert(`Failed to ${status} ${type}`);
    }
  };

  if (loading) {
    return <Loading text="Loading Admin Dashboard..." />;
  }

  if (!user) {
    return (
      <div style={styles.container}>
        <div style={styles.error}>
          <h2>Please log in to access the admin dashboard</h2>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Admin Dashboard</h1>
        <p style={styles.subtitle}>Manage platform institutions, companies, and users</p>
      </div>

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
            ...(activeTab === 'approvals' && styles.activeTab)
          }}
          onClick={() => setActiveTab('approvals')}
        >
          Pending Approvals
          {pendingApprovals && (
            <span style={styles.badge}>
              {pendingApprovals.pendingInstitutes.length + pendingApprovals.pendingCompanies.length}
            </span>
          )}
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'institutions' && styles.activeTab)
          }}
          onClick={() => setActiveTab('institutions')}
        >
          Institutions
        </button>
        <button
          style={{
            ...styles.tab,
            ...(activeTab === 'companies' && styles.activeTab)
          }}
          onClick={() => setActiveTab('companies')}
        >
          Companies
        </button>
      </div>

      <div style={styles.content}>
        {activeTab === 'overview' && (
          <div>
            <h2 style={styles.sectionTitle}>Platform Overview</h2>
            {reports && (
              <div style={styles.statsGrid}>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{reports.totalStudents}</h3>
                  <p style={styles.statLabel}>Total Students</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{reports.totalInstitutions}</h3>
                  <p style={styles.statLabel}>Institutions</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{reports.totalCompanies}</h3>
                  <p style={styles.statLabel}>Companies</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{reports.totalApplications}</h3>
                  <p style={styles.statLabel}>Applications</p>
                </div>
                <div style={styles.statCard}>
                  <h3 style={styles.statNumber}>{reports.totalJobs}</h3>
                  <p style={styles.statLabel}>Job Postings</p>
                </div>
              </div>
            )}

            {/* Activity Summary */}
            <div style={styles.activitySummary}>
              <h3 style={styles.sectionTitle}>Platform Activity</h3>
              <div style={styles.activityList}>
                {pendingApprovals && (pendingApprovals.pendingInstitutes.length + pendingApprovals.pendingCompanies.length) > 0 && (
                  <div style={styles.activityItem}>
                    ⚠️ You have {pendingApprovals.pendingInstitutes.length + pendingApprovals.pendingCompanies.length} pending approvals waiting for review
                  </div>
                )}
                {reports && reports.totalApplications > 0 && (
                  <div style={styles.activityItem}>
                    📋 {reports.totalApplications} total course and job applications submitted
                  </div>
                )}
                {reports && reports.totalJobs > 0 && (
                  <div style={styles.activityItem}>
                    💼 {reports.totalJobs} active job postings on the platform
                  </div>
                )}
                {reports && reports.totalStudents > 0 && (
                  <div style={styles.activityItem}>
                    👥 {reports.totalStudents} students registered on the platform
                  </div>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div style={styles.quickActions}>
              <h3 style={styles.sectionTitle}>Quick Actions</h3>
              <div style={styles.actionGrid}>
                <button 
                  style={styles.actionButton}
                  onClick={() => setActiveTab('approvals')}
                >
                  Review Pending Approvals
                </button>
                <button 
                  style={styles.actionButton}
                  onClick={() => setActiveTab('institutions')}
                >
                  Manage Institutions
                </button>
                <button 
                  style={styles.actionButton}
                  onClick={() => setActiveTab('companies')}
                >
                  Manage Companies
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'approvals' && (
          <div>
            <h2 style={styles.sectionTitle}>Pending Approvals</h2>
            
            {/* Pending Institutes */}
            <div style={styles.approvalSection}>
              <h3 style={styles.subsectionTitle}>
                Institutions ({pendingApprovals?.pendingInstitutes?.length || 0})
              </h3>
              {!pendingApprovals || pendingApprovals.pendingInstitutes.length === 0 ? (
                <p style={styles.noData}>No pending institution approvals</p>
              ) : (
                <div style={styles.approvalList}>
                  {pendingApprovals.pendingInstitutes.map(institute => (
                    <div key={institute.id} style={styles.approvalItem}>
                      <div style={styles.approvalInfo}>
                        <h4 style={styles.approvalName}>{institute.institutionName || institute.fullName}</h4>
                        <p style={styles.approvalEmail}>{institute.email}</p>
                        {institute.phone && (
                          <p style={styles.approvalPhone}>{institute.phone}</p>
                        )}
                        {institute.location && (
                          <p style={styles.approvalDetail}>{institute.location}</p>
                        )}
                      </div>
                      <div style={styles.approvalActions}>
                        <button
                          style={styles.approveButton}
                          onClick={() => handleApproveUser(institute.id, 'institute', 'approved')}
                        >
                          Approve
                        </button>
                        <button
                          style={styles.rejectButton}
                          onClick={() => handleApproveUser(institute.id, 'institute', 'rejected')}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pending Companies */}
            <div style={styles.approvalSection}>
              <h3 style={styles.subsectionTitle}>
                Companies ({pendingApprovals?.pendingCompanies?.length || 0})
              </h3>
              {!pendingApprovals || pendingApprovals.pendingCompanies.length === 0 ? (
                <p style={styles.noData}>No pending company approvals</p>
              ) : (
                <div style={styles.approvalList}>
                  {pendingApprovals.pendingCompanies.map(company => (
                    <div key={company.id} style={styles.approvalItem}>
                      <div style={styles.approvalInfo}>
                        <h4 style={styles.approvalName}>{company.companyName || company.fullName}</h4>
                        <p style={styles.approvalEmail}>{company.email}</p>
                        {company.phone && (
                          <p style={styles.approvalPhone}>{company.phone}</p>
                        )}
                        {company.industry && (
                          <p style={styles.approvalDetail}>{company.industry}</p>
                        )}
                      </div>
                      <div style={styles.approvalActions}>
                        <button
                          style={styles.approveButton}
                          onClick={() => handleApproveUser(company.id, 'company', 'approved')}
                        >
                          Approve
                        </button>
                        <button
                          style={styles.rejectButton}
                          onClick={() => handleApproveUser(company.id, 'company', 'rejected')}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'institutions' && (
          <ManageInstitutions />
        )}

        {activeTab === 'companies' && (
          <ManageCompanies />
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
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    transition: 'all 0.2s',
  },
  activeTab: {
    backgroundColor: '#667eea',
    color: 'white',
  },
  badge: {
    backgroundColor: '#ef4444',
    color: 'white',
    borderRadius: '9999px',
    padding: '0.25rem 0.5rem',
    fontSize: '0.75rem',
    minWidth: '1.5rem',
    textAlign: 'center',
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
  activitySummary: {
    backgroundColor: '#f0f9ff',
    padding: '1.5rem',
    borderRadius: '8px',
    border: '1px solid #e0f2fe',
    marginBottom: '2rem',
  },
  activityList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  activityItem: {
    color: '#0369a1',
    padding: '0.75rem',
    backgroundColor: 'white',
    borderRadius: '6px',
    borderLeft: '4px solid #0ea5e9',
  },
  quickActions: {
    marginTop: '2rem',
  },
  actionGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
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
  approvalSection: {
    marginBottom: '2rem',
  },
  subsectionTitle: {
    fontSize: '1.25rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#374151',
  },
  noData: {
    color: '#6b7280',
    fontStyle: 'italic',
    textAlign: 'center',
    padding: '2rem',
  },
  approvalList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  approvalItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '1.5rem',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    backgroundColor: '#f9fafb',
  },
  approvalInfo: {
    flex: 1,
  },
  approvalName: {
    fontSize: '1.125rem',
    fontWeight: '600',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  approvalEmail: {
    color: '#6b7280',
    margin: '0 0 0.25rem 0',
  },
  approvalPhone: {
    color: '#6b7280',
    margin: '0 0 0.25rem 0',
  },
  approvalDetail: {
    color: '#6b7280',
    margin: 0,
    fontSize: '0.875rem',
  },
  approvalActions: {
    display: 'flex',
    gap: '0.5rem',
  },
  approveButton: {
    backgroundColor: '#10b981',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  rejectButton: {
    backgroundColor: '#ef4444',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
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

export default AdminDashboard;