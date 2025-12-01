import React, { useState, useEffect } from 'react';
import { auth, db } from '../../firebase';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';

const StudentProfile = ({ studentId, studentProfile, onProfileUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(studentProfile || {});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        if (!studentProfile) {
          loadStudentProfile(currentUser.uid);
        } else {
          setFormData(studentProfile);
          setLoading(false);
        }
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [studentProfile]);

  const loadStudentProfile = async (currentStudentId) => {
    try {
      setLoading(true);
      
      // Get student profile from Firestore
      const studentDoc = await getDoc(doc(db, 'students', currentStudentId));
      const userDoc = await getDoc(doc(db, 'users', currentStudentId));
      
      let profileData = {};
      
      if (studentDoc.exists()) {
        profileData = studentDoc.data();
      }
      
      if (userDoc.exists()) {
        const userData = userDoc.data();
        profileData = { ...profileData, ...userData };
      }
      
      setFormData(profileData);
      setLoading(false);
    } catch (error) {
      console.error('Error loading student profile:', error);
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleArrayChange = (field, index, value) => {
    const newArray = [...(formData[field] || [])];
    newArray[index] = value;
    setFormData(prev => ({
      ...prev,
      [field]: newArray
    }));
  };

  const addArrayField = (field) => {
    setFormData(prev => ({
      ...prev,
      [field]: [...(prev[field] || []), '']
    }));
  };

  const removeArrayField = (field, index) => {
    const newArray = (formData[field] || []).filter((_, i) => i !== index);
    setFormData(prev => ({
      ...prev,
      [field]: newArray
    }));
  };

  const handleSave = async () => {
    if (!user) {
      alert('Please log in to update your profile');
      return;
    }

    // Validate required fields
    if (!formData.fullName?.trim()) {
      alert('Full name is required');
      return;
    }

    if (!formData.phone?.trim()) {
      alert('Phone number is required');
      return;
    }

    if (!formData.highSchoolGrades || formData.highSchoolGrades < 0 || formData.highSchoolGrades > 4.0) {
      alert('Please enter a valid GPA between 0 and 4.0');
      return;
    }

    setSaving(true);
    try {
      const currentUserId = user.uid;
      
      // Prepare update data for students collection
      const studentUpdateData = {
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        highSchoolGrades: parseFloat(formData.highSchoolGrades),
        workExperience: formData.workExperience ? parseInt(formData.workExperience) : 0,
        certificates: (formData.certificates || []).filter(cert => cert.trim() !== ''),
        updatedAt: new Date()
      };

      // Prepare update data for users collection
      const userUpdateData = {
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        updatedAt: new Date()
      };

      // Update both collections in parallel
      await Promise.all([
        updateDoc(doc(db, 'students', currentUserId), studentUpdateData),
        updateDoc(doc(db, 'users', currentUserId), userUpdateData)
      ]);

      // Reload the profile data
      await loadStudentProfile(currentUserId);
      
      // Notify parent component
      onProfileUpdate && onProfileUpdate();
      
      setIsEditing(false);
      alert('Profile updated successfully!');
    } catch (error) {
      console.error('Error updating profile:', error);
      alert('Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData(studentProfile || {});
    setIsEditing(false);
  };

  if (loading) {
    return <Loading text="Loading your profile..." />;
  }

  if (!user) {
    return (
      <div style={styles.error}>
        <h2>Please log in to view your profile</h2>
      </div>
    );
  }

  return (
    <div>
      <h2 style={styles.title}>Student Profile</h2>
      
      {!isEditing ? (
        // View Mode
        <div style={styles.viewMode}>
          <div style={styles.profileCard}>
            <div style={styles.profileHeader}>
              <div>
                <h3 style={styles.studentName}>{formData.fullName || 'Not Set'}</h3>
                <p style={styles.studentEmail}>{formData.email || 'No email'}</p>
              </div>
              <span
                style={{
                  ...styles.statusBadge,
                  backgroundColor: formData.isGraduate ? '#10b981' : '#f59e0b'
                }}
              >
                {formData.isGraduate ? 'GRADUATE' : 'CURRENT STUDENT'}
              </span>
            </div>

            <div style={styles.profileDetails}>
              <div style={styles.detailSection}>
                <h4 style={styles.detailTitle}>Contact Information</h4>
                <div style={styles.detailGrid}>
                  <div style={styles.detailItem}>
                    <strong>Email:</strong> {formData.email || 'Not set'}
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Phone:</strong> {formData.phone || 'Not set'}
                  </div>
                </div>
              </div>

              <div style={styles.detailSection}>
                <h4 style={styles.detailTitle}>Academic Information</h4>
                <div style={styles.detailGrid}>
                  <div style={styles.detailItem}>
                    <strong>High School GPA:</strong> {formData.highSchoolGrades ? `${formData.highSchoolGrades}/4.0` : 'Not set'}
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Work Experience:</strong> {formData.workExperience || 0} years
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Status:</strong> {formData.isGraduate ? 'Graduate' : 'Current Student'}
                  </div>
                </div>
              </div>

              {formData.certificates && formData.certificates.length > 0 && (
                <div style={styles.detailSection}>
                  <h4 style={styles.detailTitle}>Certificates & Qualifications</h4>
                  <div style={styles.certificates}>
                    {formData.certificates.map((cert, index) => (
                      <span key={index} style={styles.certificate}>
                        {cert}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {formData.isGraduate && (
                <div style={styles.graduateInfo}>
                  <h4 style={styles.detailTitle}>Graduate Profile</h4>
                  <p style={styles.graduateText}>
                    🎓 Your graduate status gives you access to job opportunities and career placement services.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div style={styles.actionSection}>
            <button
              style={styles.editButton}
              onClick={() => setIsEditing(true)}
            >
              Edit Profile
            </button>
          </div>
        </div>
      ) : (
        // Edit Mode
        <div style={styles.editMode}>
          <div style={styles.formCard}>
            <h3 style={styles.formTitle}>Edit Student Profile</h3>
            
            <form onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
              <div style={styles.formSection}>
                <h4 style={styles.sectionTitle}>Personal Information</h4>
                
                <div style={styles.formRow}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Full Name *</label>
                    <input
                      type="text"
                      name="fullName"
                      value={formData.fullName || ''}
                      onChange={handleInputChange}
                      style={styles.input}
                      required
                    />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Phone Number *</label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone || ''}
                      onChange={handleInputChange}
                      style={styles.input}
                      required
                    />
                  </div>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Email Address</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email || ''}
                    style={{...styles.input, backgroundColor: '#f3f4f6'}}
                    disabled
                    title="Email cannot be changed"
                  />
                  <small style={styles.helpText}>Email cannot be changed</small>
                </div>
              </div>

              <div style={styles.formSection}>
                <h4 style={styles.sectionTitle}>Academic Background</h4>
                
                <div style={styles.formRow}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>High School GPA *</label>
                    <input
                      type="number"
                      name="highSchoolGrades"
                      value={formData.highSchoolGrades || ''}
                      onChange={handleInputChange}
                      style={styles.input}
                      min="0"
                      max="4.0"
                      step="0.1"
                      required
                    />
                    <small style={styles.helpText}>Scale: 0.0 - 4.0</small>
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Work Experience (Years)</label>
                    <input
                      type="number"
                      name="workExperience"
                      value={formData.workExperience || ''}
                      onChange={handleInputChange}
                      style={styles.input}
                      min="0"
                      max="50"
                    />
                  </div>
                </div>
              </div>

              <div style={styles.formSection}>
                <h4 style={styles.sectionTitle}>Certificates & Qualifications</h4>
                <p style={styles.sectionSubtitle}>
                  Add any certificates or qualifications you have obtained
                </p>

                {(formData.certificates || []).map((certificate, index) => (
                  <div key={index} style={styles.arrayField}>
                    <input
                      type="text"
                      value={certificate}
                      onChange={(e) => handleArrayChange('certificates', index, e.target.value)}
                      style={styles.input}
                      placeholder="e.g., Microsoft Certified, Google Analytics, etc."
                    />
                    <button
                      type="button"
                      style={styles.removeButton}
                      onClick={() => removeArrayField('certificates', index)}
                    >
                      Remove
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  style={styles.addButton}
                  onClick={() => addArrayField('certificates')}
                >
                  + Add Certificate
                </button>
              </div>

              <div style={styles.formActions}>
                <button
                  type="submit"
                  style={styles.saveButton}
                  disabled={saving}
                >
                  {saving ? <Loading size="small" text="" /> : 'Save Changes'}
                </button>
                <button
                  type="button"
                  style={styles.cancelButton}
                  onClick={handleCancel}
                  disabled={saving}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Profile Importance Notice */}
      <div style={styles.importanceNotice}>
        <h4 style={styles.noticeTitle}>📊 Why Your Profile Matters</h4>
        <div style={styles.noticeGrid}>
          <div style={styles.noticeItem}>
            <strong>Course Eligibility</strong>
            <p>Your GPA determines which courses you can apply for</p>
          </div>
          <div style={styles.noticeItem}>
            <strong>Job Matching</strong>
            <p>Companies see your qualifications when you apply</p>
          </div>
          <div style={styles.noticeItem}>
            <strong>Career Opportunities</strong>
            <p>Better profile = More job opportunities</p>
          </div>
          <div style={styles.noticeItem}>
            <strong>Automatic Filtering</strong>
            <p>The system shows only relevant courses and jobs</p>
          </div>
        </div>
      </div>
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
  viewMode: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  profileCard: {
    backgroundColor: 'white',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '2rem',
  },
  profileHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '2rem',
    paddingBottom: '1rem',
    borderBottom: '1px solid #e5e7eb',
  },
  studentName: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  studentEmail: {
    color: '#6b7280',
    margin: 0,
  },
  statusBadge: {
    color: 'white',
    padding: '0.5rem 1rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: '600',
  },
  profileDetails: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  detailSection: {
    marginBottom: '1rem',
  },
  detailTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#374151',
  },
  detailGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '1rem',
  },
  detailItem: {
    color: '#4b5563',
    lineHeight: '1.5',
  },
  certificates: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem',
  },
  certificate: {
    backgroundColor: '#e0e7ff',
    color: '#3730a3',
    padding: '0.5rem 1rem',
    borderRadius: '6px',
    fontSize: '0.875rem',
  },
  graduateInfo: {
    backgroundColor: '#f0f9ff',
    padding: '1rem',
    borderRadius: '6px',
    border: '1px solid #e0f2fe',
  },
  graduateText: {
    color: '#0369a1',
    margin: 0,
  },
  actionSection: {
    display: 'flex',
    justifyContent: 'flex-start',
  },
  editButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '0.75rem 2rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '1rem',
    fontWeight: '600',
  },
  editMode: {
    maxWidth: '600px',
  },
  formCard: {
    backgroundColor: 'white',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '2rem',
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
  sectionSubtitle: {
    color: '#6b7280',
    fontSize: '0.875rem',
    marginBottom: '1rem',
  },
  formRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '1rem',
  },
  formGroup: {
    marginBottom: '1rem',
  },
  label: {
    display: 'block',
    marginBottom: '0.5rem',
    fontWeight: '500',
    color: '#374151',
  },
  input: {
    width: '100%',
    padding: '0.75rem',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '0.875rem',
  },
  helpText: {
    color: '#6b7280',
    fontSize: '0.75rem',
    marginTop: '0.25rem',
    display: 'block',
  },
  arrayField: {
    display: 'flex',
    gap: '0.5rem',
    marginBottom: '0.5rem',
    alignItems: 'center',
  },
  addButton: {
    backgroundColor: 'transparent',
    color: '#667eea',
    border: '1px dashed #667eea',
    padding: '0.5rem 1rem',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
  },
  removeButton: {
    backgroundColor: '#ef4444',
    color: 'white',
    border: 'none',
    padding: '0.5rem 1rem',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    whiteSpace: 'nowrap',
  },
  formActions: {
    display: 'flex',
    gap: '1rem',
    justifyContent: 'flex-end',
    marginTop: '1rem',
  },
  saveButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '0.75rem 2rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '1rem',
    fontWeight: '600',
    minWidth: '120px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#6b7280',
    color: 'white',
    padding: '0.75rem 2rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '1rem',
    fontWeight: '600',
  },
  importanceNotice: {
    marginTop: '2rem',
    backgroundColor: '#f0f9ff',
    padding: '1.5rem',
    borderRadius: '8px',
    border: '1px solid #e0f2fe',
  },
  noticeTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#0369a1',
  },
  noticeGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '1rem',
  },
  noticeItem: {
    backgroundColor: 'white',
    padding: '1rem',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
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

export default StudentProfile;