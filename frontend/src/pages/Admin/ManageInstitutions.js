import React, { useState, useEffect } from 'react';
import { auth, db } from '../../firebase';
import { 
  collection, 
  getDocs, 
  addDoc, 
  updateDoc, 
  doc,
  query,
  where,
  deleteDoc 
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';

const ManageInstitutions = () => {
  const [institutions, setInstitutions] = useState([]);
  const [filteredInstitutions, setFilteredInstitutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showFacultyForm, setShowFacultyForm] = useState(false);
  const [selectedInstitution, setSelectedInstitution] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [user, setUser] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    type: '',
    description: '',
    website: '',
    established: new Date().getFullYear(),
    accreditation: ''
  });
  const [facultyFormData, setFacultyFormData] = useState({
    name: '',
    dean: '',
    email: '',
    phone: '',
    description: '',
    departments: ['']
  });
  const [errors, setErrors] = useState({});
  const [facultyErrors, setFacultyErrors] = useState({});

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadInstitutions();
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    filterInstitutions();
  }, [institutions, statusFilter, searchTerm]);

  const loadInstitutions = async () => {
    try {
      setLoading(true);
      
      // Load all institutions from Firestore
      const institutionsQuery = query(collection(db, 'institutes'));
      const institutionsSnapshot = await getDocs(institutionsQuery);
      
      const institutionsData = await Promise.all(
        institutionsSnapshot.docs.map(async (docSnapshot) => {
          const institution = docSnapshot.data();
          
          // Load courses for this institution
          let coursesCount = 0;
          try {
            const coursesQuery = query(
              collection(db, 'courses'),
              where('institutionId', '==', docSnapshot.id)
            );
            const coursesSnapshot = await getDocs(coursesQuery);
            coursesCount = coursesSnapshot.size;
          } catch (error) {
            console.error('Error loading courses count:', error);
          }

          // Load applications for this institution
          let applicationsCount = 0;
          try {
            const applicationsQuery = query(
              collection(db, 'applications'),
              where('institutionId', '==', docSnapshot.id)
            );
            const applicationsSnapshot = await getDocs(applicationsQuery);
            applicationsCount = applicationsSnapshot.size;
          } catch (error) {
            console.error('Error loading applications count:', error);
          }

          // Load faculties for this institution
          let faculties = [];
          try {
            const facultiesQuery = query(
              collection(db, 'faculties'),
              where('institutionId', '==', docSnapshot.id)
            );
            const facultiesSnapshot = await getDocs(facultiesQuery);
            faculties = facultiesSnapshot.docs.map(facultyDoc => ({
              id: facultyDoc.id,
              ...facultyDoc.data()
            }));
          } catch (error) {
            console.error('Error loading faculties:', error);
          }

          return {
            id: docSnapshot.id,
            ...institution,
            name: institution.name || 'Unnamed Institution',
            email: institution.email || '',
            phone: institution.phone || '',
            location: institution.location || '',
            type: institution.type || 'Not specified',
            description: institution.description || 'No description provided.',
            status: institution.status || 'pending',
            website: institution.website || '',
            established: institution.established || '',
            accreditation: institution.accreditation || '',
            coursesCount,
            applicationsCount,
            faculties,
            facultiesCount: faculties.length,
            createdAt: institution.createdAt || '',
            updatedAt: institution.updatedAt || ''
          };
        })
      );

      // Sort by creation date (newest first)
      institutionsData.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      
      setInstitutions(institutionsData);
    } catch (error) {
      console.error('Error loading institutions:', error);
      alert('Failed to load institutions');
    } finally {
      setLoading(false);
    }
  };

  const filterInstitutions = () => {
    let filtered = institutions;

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(institution => institution.status === statusFilter);
    }

    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(institution => 
        institution.name.toLowerCase().includes(term) ||
        institution.email.toLowerCase().includes(term) ||
        institution.location.toLowerCase().includes(term) ||
        institution.type.toLowerCase().includes(term)
      );
    }

    setFilteredInstitutions(filtered);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handleFacultyInputChange = (e) => {
    const { name, value } = e.target;
    setFacultyFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    if (facultyErrors[name]) {
      setFacultyErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handleDepartmentChange = (index, value) => {
    const updatedDepartments = [...facultyFormData.departments];
    updatedDepartments[index] = value;
    setFacultyFormData(prev => ({
      ...prev,
      departments: updatedDepartments
    }));
  };

  const addDepartmentField = () => {
    setFacultyFormData(prev => ({
      ...prev,
      departments: [...prev.departments, '']
    }));
  };

  const removeDepartmentField = (index) => {
    if (facultyFormData.departments.length > 1) {
      const updatedDepartments = facultyFormData.departments.filter((_, i) => i !== index);
      setFacultyFormData(prev => ({
        ...prev,
        departments: updatedDepartments
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Institution name is required';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid';
    }

    if (!formData.location.trim()) {
      newErrors.location = 'Location is required';
    }

    if (!formData.type.trim()) {
      newErrors.type = 'Institution type is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateFacultyForm = () => {
    const newErrors = {};

    if (!facultyFormData.name.trim()) {
      newErrors.name = 'Faculty name is required';
    }

    if (!facultyFormData.dean.trim()) {
      newErrors.dean = 'Dean name is required';
    }

    if (facultyFormData.email && !/\S+@\S+\.\S+/.test(facultyFormData.email)) {
      newErrors.email = 'Email is invalid';
    }

    // Validate departments
    const validDepartments = facultyFormData.departments.filter(dept => dept.trim() !== '');
    if (validDepartments.length === 0) {
      newErrors.departments = 'At least one department is required';
    }

    setFacultyErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    if (!user) {
      alert('Please log in to add institutions');
      return;
    }

    try {
      const institutionData = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone?.trim() || '',
        location: formData.location.trim(),
        type: formData.type.trim(),
        description: formData.description?.trim() || '',
        website: formData.website?.trim() || '',
        established: formData.established || new Date().getFullYear(),
        accreditation: formData.accreditation?.trim() || '',
        status: 'approved', // Auto-approve when added by admin
        createdAt: new Date(),
        updatedAt: new Date(),
        addedBy: user.uid
      };

      // Add institution to Firestore
      await addDoc(collection(db, 'institutes'), institutionData);

      alert('Institution added successfully!');
      setShowAddForm(false);
      setFormData({
        name: '',
        email: '',
        phone: '',
        location: '',
        type: '',
        description: '',
        website: '',
        established: new Date().getFullYear(),
        accreditation: ''
      });
      loadInstitutions();
    } catch (error) {
      console.error('Error adding institution:', error);
      alert('Failed to add institution. Please try again.');
    }
  };

  const handleAddFaculty = (institution) => {
    setSelectedInstitution(institution);
    setFacultyFormData({
      name: '',
      dean: '',
      email: '',
      phone: '',
      description: '',
      departments: ['']
    });
    setFacultyErrors({});
    setShowFacultyForm(true);
  };

  const handleSubmitFaculty = async (e) => {
    e.preventDefault();
    
    if (!validateFacultyForm()) {
      return;
    }

    if (!user || !selectedInstitution) {
      alert('Please select an institution and log in');
      return;
    }

    try {
      const facultyData = {
        name: facultyFormData.name.trim(),
        dean: facultyFormData.dean.trim(),
        email: facultyFormData.email?.trim() || '',
        phone: facultyFormData.phone?.trim() || '',
        description: facultyFormData.description?.trim() || '',
        departments: facultyFormData.departments.filter(dept => dept.trim() !== ''),
        institutionId: selectedInstitution.id,
        institutionName: selectedInstitution.name,
        createdAt: new Date(),
        updatedAt: new Date(),
        addedBy: user.uid
      };

      // Add faculty to Firestore
      await addDoc(collection(db, 'faculties'), facultyData);

      alert('Faculty added successfully!');
      setShowFacultyForm(false);
      setSelectedInstitution(null);
      loadInstitutions(); // Reload to get updated faculties
    } catch (error) {
      console.error('Error adding faculty:', error);
      alert('Failed to add faculty. Please try again.');
    }
  };

  const handleEditFaculty = async (facultyId, updatedData) => {
    try {
      await updateDoc(doc(db, 'faculties', facultyId), {
        ...updatedData,
        updatedAt: new Date()
      });

      alert('Faculty updated successfully!');
      loadInstitutions();
    } catch (error) {
      console.error('Error updating faculty:', error);
      alert('Failed to update faculty. Please try again.');
    }
  };

  const handleDeleteFaculty = async (facultyId) => {
    if (!window.confirm('Are you sure you want to delete this faculty? This action cannot be undone.')) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'faculties', facultyId));
      alert('Faculty deleted successfully!');
      loadInstitutions();
    } catch (error) {
      console.error('Error deleting faculty:', error);
      alert('Failed to delete faculty. Please try again.');
    }
  };

  const handleStatusChange = async (institutionId, newStatus) => {
    if (!user) {
      alert('Please log in to manage institutions');
      return;
    }

    setActionLoading(institutionId);
    
    try {
      // Update institution status in Firestore
      await updateDoc(doc(db, 'institutes', institutionId), {
        status: newStatus,
        updatedAt: new Date(),
        reviewedBy: user.uid
      });

      // Create notification for institution
      await createInstitutionNotification(institutionId, newStatus);

      // Update local state
      setInstitutions(prev => prev.map(institution =>
        institution.id === institutionId
          ? { 
              ...institution, 
              status: newStatus,
              updatedAt: new Date()
            }
          : institution
      ));
      
      alert(`Institution ${newStatus} successfully`);
    } catch (error) {
      console.error('Error updating institution status:', error);
      alert('Failed to update institution status. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteInstitution = async (institutionId) => {
    if (!user) {
      alert('Please log in to delete institutions');
      return;
    }

    if (!window.confirm('Are you sure you want to permanently delete this institution? This will also delete all associated courses, applications, and faculties. This action cannot be undone.')) {
      return;
    }

    setActionLoading(institutionId);
    
    try {
      // Delete institution from Firestore
      await deleteDoc(doc(db, 'institutes', institutionId));

      // Also delete associated faculties
      const facultiesQuery = query(
        collection(db, 'faculties'),
        where('institutionId', '==', institutionId)
      );
      const facultiesSnapshot = await getDocs(facultiesQuery);
      const deleteFacultyPromises = facultiesSnapshot.docs.map(facultyDoc => 
        deleteDoc(doc(db, 'faculties', facultyDoc.id))
      );
      await Promise.all(deleteFacultyPromises);

      // Update local state
      setInstitutions(prev => prev.filter(institution => institution.id !== institutionId));
      
      alert('Institution deleted successfully');
    } catch (error) {
      console.error('Error deleting institution:', error);
      alert('Failed to delete institution. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const createInstitutionNotification = async (institutionId, status) => {
    try {
      const institution = institutions.find(i => i.id === institutionId);
      if (!institution) return;

      const notificationData = {
        institutionId: institutionId,
        type: 'status_update',
        title: `Institution Account ${status.charAt(0).toUpperCase() + status.slice(1)}`,
        message: `Your institution account has been ${status}. ${status === 'approved' ? 'You can now create courses and manage applications.' : 'Please contact support for more information.'}`,
        status: status,
        createdAt: new Date(),
        isRead: false,
        actionUrl: '/institute/dashboard'
      };

      // Add notification to Firestore
      await addDoc(collection(db, 'notifications'), notificationData);
    } catch (error) {
      console.error('Error creating notification:', error);
    }
  };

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
      all: institutions.length,
      approved: institutions.filter(i => i.status === 'approved').length,
      pending: institutions.filter(i => i.status === 'pending').length,
      suspended: institutions.filter(i => i.status === 'suspended').length,
      rejected: institutions.filter(i => i.status === 'rejected').length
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
    return <Loading text="Loading institutions..." />;
  }

  if (!user) {
    return (
      <div style={styles.error}>
        <h2>Please log in to manage institutions</h2>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Manage Institutions</h2>
          <p style={styles.subtitle}>Review and manage educational institutions</p>
        </div>
        <div style={styles.headerActions}>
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
          </div>
          <button
            style={styles.addButton}
            onClick={() => setShowAddForm(true)}
          >
            Add New Institution
          </button>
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
          <label style={styles.filterLabel}>Search Institutions:</label>
          <input
            type="text"
            placeholder="Search by name, location, or type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={styles.searchInput}
          />
        </div>
      </div>

      {/* Add Institution Form */}
      {showAddForm && (
        <div style={styles.formOverlay}>
          <div style={styles.formContainer}>
            <h3 style={styles.formTitle}>Add New Institution</h3>
            <form onSubmit={handleSubmit}>
              <div style={styles.formSection}>
                <h4 style={styles.sectionTitle}>Basic Information</h4>
                
                <div style={styles.formGroup}>
                  <label style={styles.label}>Institution Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    style={{
                      ...styles.input,
                      ...(errors.name && styles.inputError)
                    }}
                    placeholder="Enter institution name"
                  />
                  {errors.name && <span style={styles.errorText}>{errors.name}</span>}
                </div>

                <div style={styles.formRow}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Institution Type *</label>
                    <select
                      name="type"
                      value={formData.type}
                      onChange={handleInputChange}
                      style={{
                        ...styles.input,
                        ...(errors.type && styles.inputError)
                      }}
                    >
                      <option value="">Select type...</option>
                      <option value="Public University">Public University</option>
                      <option value="Private University">Private University</option>
                      <option value="Community College">Community College</option>
                      <option value="Technical Institute">Technical Institute</option>
                      <option value="Vocational School">Vocational School</option>
                      <option value="Other">Other</option>
                    </select>
                    {errors.type && <span style={styles.errorText}>{errors.type}</span>}
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Established Year</label>
                    <input
                      type="number"
                      name="established"
                      value={formData.established}
                      onChange={handleInputChange}
                      style={styles.input}
                      min="1800"
                      max={new Date().getFullYear()}
                    />
                  </div>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Accreditation</label>
                  <input
                    type="text"
                    name="accreditation"
                    value={formData.accreditation}
                    onChange={handleInputChange}
                    style={styles.input}
                    placeholder="e.g., Council on Higher Education"
                  />
                </div>
              </div>

              <div style={styles.formSection}>
                <h4 style={styles.sectionTitle}>Contact Information</h4>
                
                <div style={styles.formGroup}>
                  <label style={styles.label}>Email Address *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    style={{
                      ...styles.input,
                      ...(errors.email && styles.inputError)
                    }}
                    placeholder="Enter email address"
                  />
                  {errors.email && <span style={styles.errorText}>{errors.email}</span>}
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Phone Number</label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    style={styles.input}
                    placeholder="Enter phone number"
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Location *</label>
                  <input
                    type="text"
                    name="location"
                    value={formData.location}
                    onChange={handleInputChange}
                    style={{
                      ...styles.input,
                      ...(errors.location && styles.inputError)
                    }}
                    placeholder="Enter location"
                  />
                  {errors.location && <span style={styles.errorText}>{errors.location}</span>}
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Website</label>
                  <input
                    type="url"
                    name="website"
                    value={formData.website}
                    onChange={handleInputChange}
                    style={styles.input}
                    placeholder="https://example.com"
                  />
                </div>
              </div>

              <div style={styles.formSection}>
                <h4 style={styles.sectionTitle}>Institution Description</h4>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Description</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    style={styles.textarea}
                    rows="4"
                    placeholder="Describe the institution, its mission, and academic offerings..."
                  />
                </div>
              </div>

              <div style={styles.formActions}>
                <button
                  type="submit"
                  style={styles.submitButton}
                >
                  Add Institution
                </button>
                <button
                  type="button"
                  style={styles.cancelButton}
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Faculty Form */}
      {showFacultyForm && selectedInstitution && (
        <div style={styles.formOverlay}>
          <div style={styles.formContainer}>
            <h3 style={styles.formTitle}>
              Add Faculty to {selectedInstitution.name}
            </h3>
            <form onSubmit={handleSubmitFaculty}>
              <div style={styles.formSection}>
                <h4 style={styles.sectionTitle}>Faculty Information</h4>
                
                <div style={styles.formGroup}>
                  <label style={styles.label}>Faculty Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={facultyFormData.name}
                    onChange={handleFacultyInputChange}
                    style={{
                      ...styles.input,
                      ...(facultyErrors.name && styles.inputError)
                    }}
                    placeholder="Enter faculty name"
                  />
                  {facultyErrors.name && <span style={styles.errorText}>{facultyErrors.name}</span>}
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Dean Name *</label>
                  <input
                    type="text"
                    name="dean"
                    value={facultyFormData.dean}
                    onChange={handleFacultyInputChange}
                    style={{
                      ...styles.input,
                      ...(facultyErrors.dean && styles.inputError)
                    }}
                    placeholder="Enter dean's name"
                  />
                  {facultyErrors.dean && <span style={styles.errorText}>{facultyErrors.dean}</span>}
                </div>

                <div style={styles.formRow}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Email</label>
                    <input
                      type="email"
                      name="email"
                      value={facultyFormData.email}
                      onChange={handleFacultyInputChange}
                      style={{
                        ...styles.input,
                        ...(facultyErrors.email && styles.inputError)
                      }}
                      placeholder="Enter faculty email"
                    />
                    {facultyErrors.email && <span style={styles.errorText}>{facultyErrors.email}</span>}
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Phone</label>
                    <input
                      type="tel"
                      name="phone"
                      value={facultyFormData.phone}
                      onChange={handleFacultyInputChange}
                      style={styles.input}
                      placeholder="Enter phone number"
                    />
                  </div>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Description</label>
                  <textarea
                    name="description"
                    value={facultyFormData.description}
                    onChange={handleFacultyInputChange}
                    style={styles.textarea}
                    rows="3"
                    placeholder="Describe the faculty..."
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Departments *</label>
                  {facultyFormData.departments.map((department, index) => (
                    <div key={index} style={styles.departmentRow}>
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => handleDepartmentChange(index, e.target.value)}
                        style={styles.input}
                        placeholder={`Department ${index + 1}`}
                      />
                      {facultyFormData.departments.length > 1 && (
                        <button
                          type="button"
                          style={styles.removeButton}
                          onClick={() => removeDepartmentField(index)}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                  {facultyErrors.departments && (
                    <span style={styles.errorText}>{facultyErrors.departments}</span>
                  )}
                  <button
                    type="button"
                    style={styles.addDepartmentButton}
                    onClick={addDepartmentField}
                  >
                    + Add Another Department
                  </button>
                </div>
              </div>

              <div style={styles.formActions}>
                <button
                  type="submit"
                  style={styles.submitButton}
                >
                  Add Faculty
                </button>
                <button
                  type="button"
                  style={styles.cancelButton}
                  onClick={() => setShowFacultyForm(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Institutions List */}
      <div style={styles.institutionsList}>
        {filteredInstitutions.length === 0 ? (
          <div style={styles.noData}>
            <h3 style={styles.noDataTitle}>No Institutions Found</h3>
            <p>
              {institutions.length === 0 
                ? 'No institutions have registered yet.' 
                : 'No institutions match your current filters.'
              }
            </p>
          </div>
        ) : (
          filteredInstitutions.map(institution => (
            <div key={institution.id} style={styles.institutionCard}>
              <div style={styles.institutionInfo}>
                <div style={styles.institutionHeader}>
                  <div>
                    <h3 style={styles.institutionName}>{institution.name}</h3>
                    <p style={styles.institutionType}>{institution.type}</p>
                    {institution.accreditation && (
                      <p style={styles.accreditation}>
                        <strong>Accreditation:</strong> {institution.accreditation}
                      </p>
                    )}
                  </div>
                  <span
                    style={{
                      ...styles.statusBadge,
                      backgroundColor: getStatusColor(institution.status)
                    }}
                  >
                    {institution.status.toUpperCase()}
                  </span>
                </div>
                
                <p style={styles.institutionDescription}>{institution.description}</p>
                
                <div style={styles.institutionDetails}>
                  <div style={styles.detailGrid}>
                    <div style={styles.detailItem}>
                      <strong>Email:</strong> {institution.email}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Phone:</strong> {institution.phone || 'Not provided'}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Location:</strong> {institution.location}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Established:</strong> {institution.established || 'Not specified'}
                    </div>
                    {institution.website && (
                      <div style={styles.detailItem}>
                        <strong>Website:</strong> 
                        <a href={institution.website} target="_blank" rel="noopener noreferrer" style={styles.link}>
                          {institution.website}
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                <div style={styles.institutionStats}>
                  <div style={styles.statItem}>
                    <strong>{institution.coursesCount}</strong> Courses
                  </div>
                  <div style={styles.statItem}>
                    <strong>{institution.applicationsCount}</strong> Applications
                  </div>
                  <div style={styles.statItem}>
                    <strong>{institution.facultiesCount || 0}</strong> Faculties
                  </div>
                </div>

                {/* Faculties Section */}
                {institution.faculties && institution.faculties.length > 0 && (
                  <div style={styles.facultiesSection}>
                    <h4 style={styles.facultiesTitle}>Faculties ({institution.faculties.length})</h4>
                    <div style={styles.facultiesList}>
                      {institution.faculties.map(faculty => (
                        <div key={faculty.id} style={styles.facultyCard}>
                          <div style={styles.facultyInfo}>
                            <h5 style={styles.facultyName}>{faculty.name}</h5>
                            <p style={styles.facultyDean}><strong>Dean:</strong> {faculty.dean}</p>
                            {faculty.email && (
                              <p style={styles.facultyDetail}><strong>Email:</strong> {faculty.email}</p>
                            )}
                            {faculty.description && (
                              <p style={styles.facultyDescription}>{faculty.description}</p>
                            )}
                            {faculty.departments && faculty.departments.length > 0 && (
                              <div style={styles.departmentsList}>
                                <strong>Departments:</strong>
                                <div style={styles.departmentsGrid}>
                                  {faculty.departments.map((dept, index) => (
                                    <span key={index} style={styles.departmentTag}>
                                      {dept}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                          <div style={styles.facultyActions}>
                            <button
                              style={styles.editButton}
                              onClick={() => {/* Implement edit functionality */}}
                              title="Edit faculty"
                            >
                              Edit
                            </button>
                            <button
                              style={styles.deleteFacultyButton}
                              onClick={() => handleDeleteFaculty(faculty.id)}
                              title="Delete faculty"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={styles.metaInfo}>
                  <span style={styles.metaItem}>
                    Registered: {formatDate(institution.createdAt)}
                  </span>
                  {institution.updatedAt && institution.updatedAt !== institution.createdAt && (
                    <span style={styles.metaItem}>
                      Last updated: {formatDate(institution.updatedAt)}
                    </span>
                  )}
                </div>
              </div>

              <div style={styles.institutionActions}>
                <button
                  style={styles.facultyButton}
                  onClick={() => handleAddFaculty(institution)}
                  title="Add faculty to this institution"
                >
                  Add Faculty
                </button>
                
                {getStatusActions(institution.status).map(action => (
                  <button
                    key={action.value}
                    style={{
                      ...styles.actionButton,
                      ...styles[`${action.style}Button`]
                    }}
                    onClick={() => handleStatusChange(institution.id, action.value)}
                    disabled={actionLoading === institution.id}
                  >
                    {actionLoading === institution.id ? 
                      <Loading size="small" text="" /> : 
                      action.label
                    }
                  </button>
                ))}
                
                <button
                  style={styles.deleteButton}
                  onClick={() => handleDeleteInstitution(institution.id)}
                  disabled={actionLoading === institution.id}
                  title="Permanently delete institution"
                >
                  {actionLoading === institution.id ? 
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
        <h3 style={styles.helpTitle}>Institution Management Guide</h3>
        <div style={styles.helpGrid}>
          <div style={styles.helpItem}>
            <strong>Approved:</strong> Institution can create courses and manage applications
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
          <div style={styles.helpItem}>
            <strong>Faculties:</strong> Add faculties to organize departments and courses
          </div>
        </div>
      </div>
    </div>
  );
};

// COMPLETE STYLES OBJECT
const styles = {
  container: {
    padding: '2rem',
    maxWidth: '1200px',
    margin: '0 auto',
  },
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
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '1.5rem',
    flexWrap: 'wrap',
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
  addButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '0.75rem 1.5rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    transition: 'background-color 0.2s',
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
    cursor: 'pointer',
  },
  searchInput: {
    padding: '0.5rem',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '0.875rem',
    minWidth: '300px',
  },
  formOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '1rem',
  },
  formContainer: {
    backgroundColor: 'white',
    padding: '2rem',
    borderRadius: '8px',
    width: '100%',
    maxWidth: '600px',
    maxHeight: '90vh',
    overflow: 'auto',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
  },
  formTitle: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    marginBottom: '1.5rem',
    color: '#1f2937',
  },
  formSection: {
    padding: '1.5rem',
    border: '1px solid #e5e7eb',
    borderRadius: '6px',
    backgroundColor: '#f9fafb',
    marginBottom: '1.5rem',
  },
  sectionTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#374151',
  },
  formGroup: {
    marginBottom: '1rem',
  },
  formRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '1rem',
  },
  label: {
    display: 'block',
    marginBottom: '0.5rem',
    fontWeight: '500',
    color: '#374151',
    fontSize: '0.875rem',
  },
  input: {
    width: '100%',
    padding: '0.75rem',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '0.875rem',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s, box-shadow 0.2s',
  },
  textarea: {
    width: '100%',
    padding: '0.75rem',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '0.875rem',
    resize: 'vertical',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
    minHeight: '80px',
  },
  inputError: {
    borderColor: '#ef4444',
    boxShadow: '0 0 0 3px rgba(239, 68, 68, 0.1)',
  },
  errorText: {
    color: '#ef4444',
    fontSize: '0.75rem',
    marginTop: '0.25rem',
    display: 'block',
  },
  formActions: {
    display: 'flex',
    gap: '1rem',
    justifyContent: 'flex-end',
    marginTop: '1rem',
  },
  submitButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '0.75rem 1.5rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    transition: 'background-color 0.2s',
  },
  cancelButton: {
    backgroundColor: '#6b7280',
    color: 'white',
    padding: '0.75rem 1.5rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    transition: 'background-color 0.2s',
  },
  institutionsList: {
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
  institutionCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '1.5rem',
    backgroundColor: 'white',
    gap: '1.5rem',
    transition: 'box-shadow 0.2s',
  },
  institutionInfo: {
    flex: 1,
  },
  institutionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '1rem',
  },
  institutionName: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  institutionType: {
    color: '#667eea',
    fontWeight: '600',
    margin: '0 0 0.5rem 0',
    fontSize: '0.875rem',
  },
  accreditation: {
    color: '#6b7280',
    margin: 0,
    fontSize: '0.875rem',
  },
  statusBadge: {
    color: 'white',
    padding: '0.5rem 1rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: '600',
    whiteSpace: 'nowrap',
  },
  institutionDescription: {
    color: '#6b7280',
    margin: '0 0 1rem 0',
    lineHeight: '1.5',
  },
  institutionDetails: {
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
  institutionStats: {
    display: 'flex',
    gap: '1.5rem',
    marginBottom: '1rem',
    flexWrap: 'wrap',
  },
  statItem: {
    color: '#6b7280',
    fontSize: '0.875rem',
    fontWeight: '500',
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
  institutionActions: {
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
    transition: 'background-color 0.2s',
  },
  facultyButton: {
    backgroundColor: '#8b5cf6',
    color: 'white',
    padding: '0.75rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    marginBottom: '0.5rem',
    width: '100%',
    transition: 'background-color 0.2s',
  },
  facultiesSection: {
    marginTop: '1rem',
    padding: '1rem',
    backgroundColor: '#f8fafc',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
  },
  facultiesTitle: {
    fontSize: '1rem',
    fontWeight: '600',
    marginBottom: '0.75rem',
    color: '#374151',
  },
  facultiesList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  facultyCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: '1rem',
    backgroundColor: 'white',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
    transition: 'box-shadow 0.2s',
  },
  facultyInfo: {
    flex: 1,
  },
  facultyName: {
    fontSize: '1rem',
    fontWeight: '600',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  facultyDean: {
    color: '#6b7280',
    margin: '0 0 0.25rem 0',
    fontSize: '0.875rem',
  },
  facultyDetail: {
    color: '#6b7280',
    margin: '0 0 0.25rem 0',
    fontSize: '0.875rem',
  },
  facultyDescription: {
    color: '#6b7280',
    margin: '0.5rem 0',
    fontSize: '0.875rem',
    lineHeight: '1.4',
  },
  departmentsList: {
    marginTop: '0.5rem',
  },
  departmentsGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem',
    marginTop: '0.25rem',
  },
  departmentTag: {
    backgroundColor: '#e0e7ff',
    color: '#3730a3',
    padding: '0.25rem 0.5rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontWeight: '500',
  },
  facultyActions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    minWidth: '80px',
  },
  editButton: {
    backgroundColor: '#f59e0b',
    color: 'white',
    padding: '0.5rem 0.75rem',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    fontWeight: '500',
    transition: 'background-color 0.2s',
  },
  deleteFacultyButton: {
    backgroundColor: '#ef4444',
    color: 'white',
    padding: '0.5rem 0.75rem',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    fontWeight: '500',
    transition: 'background-color 0.2s',
  },
  departmentRow: {
    display: 'flex',
    gap: '0.5rem',
    marginBottom: '0.5rem',
    alignItems: 'center',
  },
  removeButton: {
    backgroundColor: '#ef4444',
    color: 'white',
    padding: '0.5rem 0.75rem',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    whiteSpace: 'nowrap',
    transition: 'background-color 0.2s',
  },
  addDepartmentButton: {
    backgroundColor: 'transparent',
    color: '#667eea',
    padding: '0.5rem',
    border: '1px dashed #667eea',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    width: '100%',
    transition: 'all 0.2s',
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

// Add hover effects
const addHoverEffects = () => {
  if (typeof document !== 'undefined') {
    const style = document.createElement('style');
    style.textContent = `
      button:hover {
        opacity: 0.9;
        transform: translateY(-1px);
      }
      [style*="background-color: #667eea"]:hover {
        background-color: #5a6fd8 !important;
      }
      [style*="background-color: #8b5cf6"]:hover {
        background-color: #7c3aed !important;
      }
      [style*="background-color: #10b981"]:hover {
        background-color: #059669 !important;
      }
      [style*="background-color: #f59e0b"]:hover {
        background-color: #d97706 !important;
      }
      [style*="background-color: #ef4444"]:hover {
        background-color: #dc2626 !important;
      }
      [style*="background-color: #dc2626"]:hover {
        background-color: #b91c1c !important;
      }
      [style*="background-color: #6b7280"]:hover {
        background-color: #4b5563 !important;
      }
      [style*="border: 1px dashed #667eea"]:hover {
        background-color: #f8fafc !important;
        border-color: #5a6fd8 !important;
      }
      .institution-card:hover {
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
      }
      .faculty-card:hover {
        box-shadow: 0 2px 4px -1px rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.06);
      }
      input:focus, textarea:focus, select:focus {
        outline: none;
        border-color: #667eea;
        box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
      }
    `;
    document.head.appendChild(style);
  }
};

// Initialize hover effects
if (typeof window !== 'undefined') {
  addHoverEffects();
}

export default ManageInstitutions;