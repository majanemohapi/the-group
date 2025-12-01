import React, { useState, useEffect } from 'react';
import { auth, db } from '../../firebase';
import { 
  collection, 
  getDocs, 
  updateDoc, 
  doc,
  query,
  where,
  deleteDoc,
  addDoc
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';

const ManageCompanies = () => {
  const [companies, setCompanies] = useState([]);
  const [filteredCompanies, setFilteredCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadCompanies();
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    filterCompanies();
  }, [companies, statusFilter, searchTerm]);

  const loadCompanies = async () => {
    try {
      setLoading(true);
      
      // ✅ FIXED: Changed from 'companies' to 'companys'
      const companiesQuery = query(collection(db, 'companys')); // ← This line changed
      const companiesSnapshot = await getDocs(companiesQuery);
      
      const companiesData = companiesSnapshot.docs.map(docSnapshot => ({
        id: docSnapshot.id,
        ...docSnapshot.data(),
        // Ensure all required fields exist
        name: docSnapshot.data().name || 'Unnamed Company',
        email: docSnapshot.data().email || '',
        phone: docSnapshot.data().phone || '',
        status: docSnapshot.data().status || 'pending',
        industry: docSnapshot.data().industry || 'Not specified',
        description: docSnapshot.data().description || 'No description provided.',
        address: docSnapshot.data().address || '',
        contactPerson: docSnapshot.data().contactPerson || '',
        website: docSnapshot.data().website || '',
        createdAt: docSnapshot.data().createdAt || docSnapshot.data().createdAt,
        updatedAt: docSnapshot.data().updatedAt || ''
      }));

      // Sort by creation date (newest first)
      companiesData.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      
      setCompanies(companiesData);
    } catch (error) {
      console.error('Error loading companies:', error);
      alert('Failed to load companies');
    } finally {
      setLoading(false);
    }
  };

  const filterCompanies = () => {
    let filtered = companies;

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(company => company.status === statusFilter);
    }

    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(company => 
        company.name.toLowerCase().includes(term) ||
        company.email.toLowerCase().includes(term) ||
        company.industry.toLowerCase().includes(term) ||
        (company.contactPerson && company.contactPerson.toLowerCase().includes(term))
      );
    }

    setFilteredCompanies(filtered);
  };

  const handleStatusChange = async (companyId, newStatus) => {
    if (!user) {
      alert('Please log in to manage companies');
      return;
    }

    setActionLoading(companyId);
    
    try {
      // ✅ FIXED: Changed from 'companies' to 'companys'
      await updateDoc(doc(db, 'companys', companyId), { // ← This line changed
        status: newStatus,
        updatedAt: new Date(),
        reviewedBy: user.uid
      });

      // Create notification for company
      await createCompanyNotification(companyId, newStatus);

      // Update local state
      setCompanies(prev => prev.map(company =>
        company.id === companyId
          ? { 
              ...company, 
              status: newStatus,
              updatedAt: new Date()
            }
          : company
      ));
      
      alert(`Company ${newStatus} successfully`);
    } catch (error) {
      console.error('Error updating company status:', error);
      alert('Failed to update company status. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteCompany = async (companyId) => {
    if (!user) {
      alert('Please log in to delete companies');
      return;
    }

    if (!window.confirm('Are you sure you want to permanently delete this company? This action cannot be undone.')) {
      return;
    }

    setActionLoading(companyId);
    
    try {
      // ✅ FIXED: Changed from 'companies' to 'companys'
      await deleteDoc(doc(db, 'companys', companyId)); // ← This line changed

      // Update local state
      setCompanies(prev => prev.filter(company => company.id !== companyId));
      
      alert('Company deleted successfully');
    } catch (error) {
      console.error('Error deleting company:', error);
      alert('Failed to delete company. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const createCompanyNotification = async (companyId, status) => {
    try {
      const company = companies.find(c => c.id === companyId);
      if (!company) return;

      const notificationData = {
        companyId: companyId,
        type: 'status_update',
        title: `Company Account ${status.charAt(0).toUpperCase() + status.slice(1)}`,
        message: `Your company account has been ${status}. ${status === 'approved' ? 'You can now post jobs and access all features.' : 'Please contact support for more information.'}`,
        status: status,
        createdAt: new Date(),
        isRead: false,
        actionUrl: '/company/dashboard'
      };

      // Add notification to Firestore
      await addDoc(collection(db, 'notifications'), notificationData);
    } catch (error) {
      console.error('Error creating notification:', error);
    }
  };

  // ... rest of your functions remain the same (getStatusColor, getStatusActions, etc.)

  const getStatusColor = (status) => {
    switch (status) {
      case 'approved': return '#10b981';
      case 'pending': return '#f59e0b';
      case 'suspended': return '#ef4444';
      case 'rejected': return '#6b7280';
      default: return '#6b7280';
    }
  };

  const getStatusActions = (status) => {
    switch (status) {
      case 'pending':
        return [
          { label: 'Approve', value: 'approved', style: 'success' },
          { label: 'Reject', value: 'rejected', style: 'danger' }
        ];
      case 'approved':
        return [
          { label: 'Suspend', value: 'suspended', style: 'warning' }
        ];
      case 'suspended':
        return [
          { label: 'Re-activate', value: 'approved', style: 'success' },
          { label: 'Reject', value: 'rejected', style: 'danger' }
        ];
      case 'rejected':
        return [
          { label: 'Approve', value: 'approved', style: 'success' }
        ];
      default:
        return [];
    }
  };

  const getStatusCounts = () => {
    const counts = {
      all: companies.length,
      approved: companies.filter(c => c.status === 'approved').length,
      pending: companies.filter(c => c.status === 'pending').length,
      suspended: companies.filter(c => c.status === 'suspended').length,
      rejected: companies.filter(c => c.status === 'rejected').length
    };
    return counts;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      return 'Invalid Date';
    }
  };

  const statusCounts = getStatusCounts();

  if (loading) {
    return <Loading text="Loading companies..." />;
  }

  if (!user) {
    return (
      <div style={styles.error}>
        <h2>Please log in to manage companies</h2>
      </div>
    );
  }

  return (
    <div>
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Manage Companies</h2>
          <p style={styles.subtitle}>Review and manage company registrations</p>
        </div>
        <div style={styles.stats}>
          <span style={styles.stat}>
            Total: <strong>{statusCounts.all}</strong>
          </span>
          <span style={styles.stat}>
            Approved: <strong style={{ color: '#10b981' }}>{statusCounts.approved}</strong>
          </span>
          <span style={styles.stat}>
            Pending: <strong style={{ color: '#f59e0b' }}>{statusCounts.pending}</strong>
          </span>
          <span style={styles.stat}>
            Suspended: <strong style={{ color: '#ef4444' }}>{statusCounts.suspended}</strong>
          </span>
        </div>
      </div>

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
            <option value="approved">Approved ({statusCounts.approved})</option>
            <option value="suspended">Suspended ({statusCounts.suspended})</option>
            <option value="rejected">Rejected ({statusCounts.rejected})</option>
          </select>
        </div>

        <div style={styles.filterGroup}>
          <label style={styles.filterLabel}>Search Companies:</label>
          <input
            type="text"
            placeholder="Search by name, email, or industry..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={styles.searchInput}
          />
        </div>
      </div>

      {/* Companies List */}
      <div style={styles.companiesList}>
        {filteredCompanies.length === 0 ? (
          <div style={styles.noData}>
            <h3 style={styles.noDataTitle}>No Companies Found</h3>
            <p>
              {companies.length === 0 
                ? 'No companies have registered yet.' 
                : 'No companies match your current filters.'
              }
            </p>
          </div>
        ) : (
          filteredCompanies.map(company => (
            <div key={company.id} style={styles.companyCard}>
              <div style={styles.companyInfo}>
                <div style={styles.companyHeader}>
                  <div>
                    <h3 style={styles.companyName}>{company.name}</h3>
                    <p style={styles.companyIndustry}>{company.industry}</p>
                  </div>
                  <span
                    style={{
                      ...styles.statusBadge,
                      backgroundColor: getStatusColor(company.status)
                    }}
                  >
                    {company.status.toUpperCase()}
                  </span>
                </div>
                
                <p style={styles.companyDescription}>{company.description}</p>
                
                <div style={styles.companyDetails}>
                  <div style={styles.detailGrid}>
                    <div style={styles.detailItem}>
                      <strong>Email:</strong> {company.email}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Phone:</strong> {company.phone || 'Not provided'}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Contact Person:</strong> {company.contactPerson || 'Not specified'}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Address:</strong> {company.address || 'Not provided'}
                    </div>
                    {company.website && (
                      <div style={styles.detailItem}>
                        <strong>Website:</strong> 
                        <a href={company.website} target="_blank" rel="noopener noreferrer" style={styles.link}>
                          {company.website}
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                <div style={styles.metaInfo}>
                  <span style={styles.metaItem}>
                    Registered: {formatDate(company.createdAt)}
                  </span>
                  {company.updatedAt && company.updatedAt !== company.createdAt && (
                    <span style={styles.metaItem}>
                      Last updated: {formatDate(company.updatedAt)}
                    </span>
                  )}
                </div>
              </div>

              <div style={styles.companyActions}>
                {getStatusActions(company.status).map(action => (
                  <button
                    key={action.value}
                    style={{
                      ...styles.actionButton,
                      ...styles[`${action.style}Button`]
                    }}
                    onClick={() => handleStatusChange(company.id, action.value)}
                    disabled={actionLoading === company.id}
                  >
                    {actionLoading === company.id ? 
                      <Loading size="small" text="" /> : 
                      action.label
                    }
                  </button>
                ))}
                
                <button
                  style={styles.deleteButton}
                  onClick={() => handleDeleteCompany(company.id)}
                  disabled={actionLoading === company.id}
                  title="Permanently delete company"
                >
                  {actionLoading === company.id ? 
                    <Loading size="small" text="" /> : 
                    'Delete'
                  }
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Help Section */}
      <div style={styles.helpSection}>
        <h3 style={styles.helpTitle}>Company Management Guide</h3>
        <div style={styles.helpGrid}>
          <div style={styles.helpItem}>
            <strong>Approved:</strong> Company can post jobs and access all platform features
          </div>
          <div style={styles.helpItem}>
            <strong>Pending:</strong> New registration waiting for admin approval
          </div>
          <div style={styles.helpItem}>
            <strong>Suspended:</strong> Temporarily blocked from platform access
          </div>
          <div style={styles.helpItem}>
            <strong>Rejected:</strong> Registration denied, cannot access platform
          </div>
        </div>
      </div>
    </div>
  );
};

// Your styles remain exactly the same...
const styles = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '2rem',
    flexWrap: 'wrap',
    gap: '1rem',
  },
  title: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    color: '#1f2937',
    margin: '0 0 0.5rem 0',
  },
  subtitle: {
    color: '#6b7280',
    margin: 0,
  },
  stats: {
    display: 'flex',
    gap: '1.5rem',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  stat: {
    color: '#6b7280',
    fontSize: '0.875rem',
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
  searchInput: {
    padding: '0.5rem',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '0.875app',
    minWidth: '300px',
  },
  companiesList: {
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
  companyCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '1.5rem',
    backgroundColor: 'white',
    gap: '1.5rem',
  },
  companyInfo: {
    flex: 1,
  },
  companyHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '1rem',
  },
  companyName: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  companyIndustry: {
    color: '#667eea',
    fontWeight: '600',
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
  companyDescription: {
    color: '#6b7280',
    margin: '0 0 1rem 0',
    lineHeight: '1.5',
  },
  companyDetails: {
    marginBottom: '1rem',
  },
  detailGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '0.75rem',
  },
  detailItem: {
    color: '#4b5563',
    fontSize: '0.875rem',
    lineHeight: '1.4',
  },
  link: {
    color: '#667eea',
    textDecoration: 'none',
    marginLeft: '0.25rem',
  },
  metaInfo: {
    display: 'flex',
    gap: '1rem',
    flexWrap: 'wrap',
  },
  metaItem: {
    color: '#9ca3af',
    fontSize: '0.75rem',
    fontStyle: 'italic',
  },
  companyActions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    minWidth: '120px',
  },
  actionButton: {
    padding: '0.75rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    transition: 'all 0.2s',
    minWidth: '100px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successButton: {
    backgroundColor: '#10b981',
    color: 'white',
  },
  warningButton: {
    backgroundColor: '#f59e0b',
    color: 'white',
  },
  dangerButton: {
    backgroundColor: '#ef4444',
    color: 'white',
  },
  deleteButton: {
    backgroundColor: '#dc2626',
    color: 'white',
    padding: '0.75rem 1rem',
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
  helpSection: {
    marginTop: '3rem',
    padding: '1.5rem',
    backgroundColor: '#f8fafc',
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
  },
  helpTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#374151',
  },
  helpGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '1rem',
  },
  helpItem: {
    color: '#6b7280',
    fontSize: '0.875rem',
    lineHeight: '1.5',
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

export default ManageCompanies;