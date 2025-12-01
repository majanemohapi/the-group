import React, { useState, useEffect } from 'react';
import { auth, db, storage } from '../../firebase';
import { 
  doc, 
  getDoc, 
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs 
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';

const InstituteProfile = ({ instituteId }) => {
  const [profile, setProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadProfile(currentUser.uid);
        loadStats(currentUser.uid);
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const loadProfile = async (currentInstituteId) => {
    try {
      setLoading(true);
      
      const instituteDoc = await getDoc(doc(db, 'institutes', currentInstituteId));
      
      if (instituteDoc.exists()) {
        const instituteData = instituteDoc.data();
        const profileData = {
          id: instituteDoc.id,
          ...instituteData,
          // Ensure all required fields exist
          name: instituteData.name || '',
          email: instituteData.email || '',
          phone: instituteData.phone || '',
          description: instituteData.description || '',
          website: instituteData.website || '',
          address: instituteData.address || '',
          established: instituteData.established || '',
          type: instituteData.type || '',
          faculties: instituteData.faculties || 0,
          students: instituteData.students || 0,
          status: instituteData.status || 'pending',
          logoUrl: instituteData.logoUrl || '',
          contactPerson: instituteData.contactPerson || '',
          accreditation: instituteData.accreditation || '',
          programs: instituteData.programs || []
        };
        
        setProfile(profileData);
        setFormData(profileData);
      } else {
        // Create default profile structure if document doesn't exist
        const defaultProfile = {
          id: currentInstituteId,
          name: '',
          email: user?.email || '',
          phone: '',
          description: '',
          website: '',
          address: '',
          established: new Date().getFullYear(),
          type: '',
          faculties: 0,
          students: 0,
          status: 'pending',
          logoUrl: '',
          contactPerson: '',
          accreditation: '',
          programs: []
        };
        setProfile(defaultProfile);
        setFormData(defaultProfile);
        
        // Create the document in Firestore with initial data
        await setDoc(doc(db, 'institutes', currentInstituteId), {
          ...defaultProfile,
          uid: currentInstituteId,
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      alert('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async (instituteId) => {
    try {
      // Load courses count
      const coursesQuery = query(
        collection(db, 'courses'),
        where('institutionId', '==', instituteId)
      );
      const coursesSnapshot = await getDocs(coursesQuery);
      
      // Load applications count
      const applicationsQuery = query(
        collection(db, 'applications'),
        where('institutionId', '==', instituteId)
      );
      const applicationsSnapshot = await getDocs(applicationsQuery);
      
      setStats({
        courses: coursesSnapshot.size,
        applications: applicationsSnapshot.size,
        publishedCourses: coursesSnapshot.docs.filter(doc => doc.data().admissionResultsPublished).length
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' ? parseInt(value) || 0 : value
    }));
  };

  const handleLogoUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file');
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      alert('File size must be less than 2MB');
      return;
    }

    setUploadingLogo(true);
    
    try {
      const logoRef = ref(storage, `institutes/${user.uid}/logo/${file.name}`);
      const snapshot = await uploadBytes(logoRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);
      
      setFormData(prev => ({
        ...prev,
        logoUrl: downloadURL
      }));
      
      alert('Logo uploaded successfully!');
    } catch (error) {
      console.error('Error uploading logo:', error);
      alert('Failed to upload logo');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async () => {
    if (!user) {
      alert('Please log in to update profile');
      return;
    }

    // Basic validation
    if (!formData.name?.trim()) {
      alert('Institution name is required');
      return;
    }

    if (!formData.email?.trim()) {
      alert('Email is required');
      return;
    }

    if (!formData.type?.trim()) {
      alert('Institution type is required');
      return;
    }

    setSaving(true);
    
    try {
      const profileData = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone?.trim() || '',
        description: formData.description?.trim() || '',
        website: formData.website?.trim() || '',
        address: formData.address?.trim() || '',
        established: formData.established || new Date().getFullYear(),
        type: formData.type.trim(),
        faculties: formData.faculties || 0,
        students: formData.students || 0,
        logoUrl: formData.logoUrl || '',
        contactPerson: formData.contactPerson?.trim() || '',
        accreditation: formData.accreditation?.trim() || '',
        programs: formData.programs || [],
        updatedAt: new Date(),
        uid: user.uid,
        status: profile?.status || 'pending'
      };

      // Use setDoc with merge: true to handle both create and update
      await setDoc(doc(db, 'institutes', user.uid), profileData, { merge: true });

      // Update local state
      setProfile(prev => ({
        ...prev,
        ...profileData
      }));
      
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
    setFormData(profile);
    setIsEditing(false);
  };

  const addProgram = () => {
    setFormData(prev => ({
      ...prev,
      programs: [...(prev.programs || []), { name: '', duration: '', level: '' }]
    }));
  };

  const updateProgram = (index, field, value) => {
    setFormData(prev => {
      const updatedPrograms = [...(prev.programs || [])];
      updatedPrograms[index] = {
        ...updatedPrograms[index],
        [field]: value
      };
      return { ...prev, programs: updatedPrograms };
    });
  };

  const removeProgram = (index) => {
    setFormData(prev => {
      const updatedPrograms = [...(prev.programs || [])];
      updatedPrograms.splice(index, 1);
      return { ...prev, programs: updatedPrograms };
    });
  };

  if (loading) {
    return <Loading text="Loading institute profile..." />;
  }

  if (!user) {
    return (
      <div style={styles.error}>
        <h2>Please log in to view profile</h2>
      </div>
    );
  }

  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>Institute Profile</h2>
        <p style={styles.subtitle}>Manage your institution information and profile details</p>
      </div>

      {/* Statistics Cards */}
      {stats && (
        <div style={styles.statsGrid}>
          <div style={styles.statCard}>
            <div style={styles.statNumber}>{stats.courses}</div>
            <div style={styles.statLabel}>Total Courses</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statNumber}>{stats.applications}</div>
            <div style={styles.statLabel}>Total Applications</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statNumber}>{stats.publishedCourses}</div>
            <div style={styles.statLabel}>Published Results</div>
          </div>
        </div>
      )}

      <div style={styles.profileContainer}>
        {!isEditing ? (
          // View Mode
          <div style={styles.viewMode}>
            <div style={styles.profileCard}>
              <div style={styles.profileHeader}>
                <div style={styles.profileBasicInfo}>
                  {profile.logoUrl && (
                    <img 
                      src={profile.logoUrl} 
                      alt={`${profile.name} logo`}
                      style={styles.logo}
                    />
                  )}
                  <div>
                    <h3 style={styles.instituteName}>{profile.name}</h3>
                    <p style={styles.instituteType}>{profile.type}</p>
                    {profile.accreditation && (
                      <p style={styles.accreditation}>
                        <strong>Accreditation:</strong> {profile.accreditation}
                      </p>
                    )}
                  </div>
                </div>
                <span
                  style={{
                    ...styles.statusBadge,
                    backgroundColor: profile.status === 'approved' ? '#10b981' : 
                                   profile.status === 'pending' ? '#f59e0b' : '#ef4444'
                  }}
                >
                  {profile.status?.toUpperCase() || 'PENDING'}
                </span>
              </div>

              <div style={styles.profileDetails}>
                <div style={styles.detailSection}>
                  <h4 style={styles.detailTitle}>Contact Information</h4>
                  <div style={styles.detailGrid}>
                    <div style={styles.detailItem}>
                      <strong>Email:</strong> {profile.email}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Phone:</strong> {profile.phone || 'Not provided'}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Website:</strong> 
                      {profile.website ? (
                        <a href={profile.website} target="_blank" rel="noopener noreferrer" style={styles.link}>
                          {profile.website}
                        </a>
                      ) : 'Not provided'}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Address:</strong> {profile.address || 'Not provided'}
                    </div>
                    {profile.contactPerson && (
                      <div style={styles.detailItem}>
                        <strong>Contact Person:</strong> {profile.contactPerson}
                      </div>
                    )}
                  </div>
                </div>

                <div style={styles.detailSection}>
                  <h4 style={styles.detailTitle}>Institution Details</h4>
                  <div style={styles.detailGrid}>
                    <div style={styles.detailItem}>
                      <strong>Established:</strong> {profile.established || 'Not provided'}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Type:</strong> {profile.type}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Faculties:</strong> {profile.faculties || 'Not specified'}
                    </div>
                    <div style={styles.detailItem}>
                      <strong>Students:</strong> {profile.students?.toLocaleString() || 'Not specified'}
                    </div>
                  </div>
                </div>

                {profile.programs && profile.programs.length > 0 && (
                  <div style={styles.detailSection}>
                    <h4 style={styles.detailTitle}>Academic Programs</h4>
                    <div style={styles.programsList}>
                      {profile.programs.map((program, index) => (
                        <div key={index} style={styles.programItem}>
                          <strong>{program.name}</strong> - {program.level} ({program.duration})
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={styles.detailSection}>
                  <h4 style={styles.detailTitle}>About Us</h4>
                  <p style={styles.description}>
                    {profile.description || 'No description provided.'}
                  </p>
                </div>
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
              <h3 style={styles.formTitle}>Edit Institute Profile</h3>
              
              <form onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
                {/* Logo Upload */}
                <div style={styles.formSection}>
                  <h4 style={styles.sectionTitle}>Institution Logo</h4>
                  <div style={styles.logoUploadSection}>
                    {formData.logoUrl && (
                      <img 
                        src={formData.logoUrl} 
                        alt="Current logo"
                        style={styles.logoPreview}
                      />
                    )}
                    <div style={styles.uploadControls}>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        style={styles.fileInput}
                        id="logoUpload"
                      />
                      <label htmlFor="logoUpload" style={styles.uploadButton}>
                        {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                      </label>
                      {uploadingLogo && <Loading size="small" text="" />}
                    </div>
                  </div>
                </div>

                <div style={styles.formSection}>
                  <h4 style={styles.sectionTitle}>Basic Information</h4>
                  
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Institution Name *</label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name || ''}
                      onChange={handleInputChange}
                      style={styles.input}
                      required
                    />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Institution Type *</label>
                    <select
                      name="type"
                      value={formData.type || ''}
                      onChange={handleInputChange}
                      style={styles.input}
                      required
                    >
                      <option value="">Select type...</option>
                      <option value="Public University">Public University</option>
                      <option value="Private University">Private University</option>
                      <option value="Community College">Community College</option>
                      <option value="Technical Institute">Technical Institute</option>
                      <option value="Vocational School">Vocational School</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div style={styles.formRow}>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Established Year</label>
                      <input
                        type="number"
                        name="established"
                        value={formData.established || ''}
                        onChange={handleInputChange}
                        style={styles.input}
                        min="1800"
                        max={new Date().getFullYear()}
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Number of Faculties</label>
                      <input
                        type="number"
                        name="faculties"
                        value={formData.faculties || ''}
                        onChange={handleInputChange}
                        style={styles.input}
                        min="0"
                      />
                    </div>
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Accreditation</label>
                    <input
                      type="text"
                      name="accreditation"
                      value={formData.accreditation || ''}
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
                      value={formData.email || ''}
                      onChange={handleInputChange}
                      style={styles.input}
                      required
                    />
                  </div>

                  <div style={styles.formRow}>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Phone Number</label>
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone || ''}
                        onChange={handleInputChange}
                        style={styles.input}
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Contact Person</label>
                      <input
                        type="text"
                        name="contactPerson"
                        value={formData.contactPerson || ''}
                        onChange={handleInputChange}
                        style={styles.input}
                      />
                    </div>
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Website</label>
                    <input
                      type="url"
                      name="website"
                      value={formData.website || ''}
                      onChange={handleInputChange}
                      style={styles.input}
                      placeholder="https://example.com"
                    />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Address</label>
                    <textarea
                      name="address"
                      value={formData.address || ''}
                      onChange={handleInputChange}
                      style={styles.textarea}
                      rows="3"
                      placeholder="Full institution address"
                    />
                  </div>
                </div>

                <div style={styles.formSection}>
                  <h4 style={styles.sectionTitle}>Academic Programs</h4>
                  <div style={styles.programsForm}>
                    {(formData.programs || []).map((program, index) => (
                      <div key={index} style={styles.programFormRow}>
                        <input
                          type="text"
                          placeholder="Program name"
                          value={program.name}
                          onChange={(e) => updateProgram(index, 'name', e.target.value)}
                          style={styles.programInput}
                        />
                        <select
                          value={program.level}
                          onChange={(e) => updateProgram(index, 'level', e.target.value)}
                          style={styles.programSelect}
                        >
                          <option value="">Level</option>
                          <option value="Certificate">Certificate</option>
                          <option value="Diploma">Diploma</option>
                          <option value="Bachelor">Bachelor</option>
                          <option value="Master">Master</option>
                          <option value="PhD">PhD</option>
                        </select>
                        <input
                          type="text"
                          placeholder="Duration (e.g., 4 years)"
                          value={program.duration}
                          onChange={(e) => updateProgram(index, 'duration', e.target.value)}
                          style={styles.programInput}
                        />
                        <button
                          type="button"
                          onClick={() => removeProgram(index)}
                          style={styles.removeProgramButton}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addProgram}
                      style={styles.addProgramButton}
                    >
                      + Add Program
                    </button>
                  </div>
                </div>

                <div style={styles.formSection}>
                  <h4 style={styles.sectionTitle}>Institution Description</h4>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>About Your Institution *</label>
                    <textarea
                      name="description"
                      value={formData.description || ''}
                      onChange={handleInputChange}
                      style={styles.textarea}
                      rows="5"
                      placeholder="Describe your institution, mission, values, and academic offerings..."
                      required
                    />
                  </div>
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
      </div>
    </div>
  );
};

const styles = {
  header: {
    marginBottom: '2rem',
  },
  title: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    marginBottom: '0.5rem',
    color: '#1f2937',
  },
  subtitle: {
    color: '#6b7280',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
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
  profileContainer: {
    maxWidth: '800px',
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
  profileBasicInfo: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '1rem',
    flex: 1,
  },
  logo: {
    width: '80px',
    height: '80px',
    borderRadius: '8px',
    objectFit: 'cover',
    border: '1px solid #e5e7eb',
  },
  instituteName: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  instituteType: {
    color: '#667eea',
    fontWeight: '600',
    margin: '0 0 0.5rem 0',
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
  programsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  programItem: {
    padding: '0.75rem',
    backgroundColor: '#f8fafc',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
    fontSize: '0.875rem',
  },
  link: {
    color: '#667eea',
    textDecoration: 'none',
  },
  description: {
    color: '#4b5563',
    lineHeight: '1.6',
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
    maxWidth: '800px',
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
  logoUploadSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  logoPreview: {
    width: '80px',
    height: '80px',
    borderRadius: '8px',
    objectFit: 'cover',
    border: '1px solid #e5e7eb',
  },
  uploadControls: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  fileInput: {
    display: 'none',
  },
  uploadButton: {
    backgroundColor: '#6b7280',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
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
  },
  input: {
    width: '100%',
    padding: '0.75rem',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '0.875rem',
  },
  textarea: {
    width: '100%',
    padding: '0.75rem',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '0.875rem',
    resize: 'vertical',
  },
  programsForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  programFormRow: {
    display: 'grid',
    gridTemplateColumns: '2fr 1fr 1fr auto',
    gap: '0.5rem',
    alignItems: 'center',
  },
  programInput: {
    padding: '0.5rem',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    fontSize: '0.875rem',
  },
  programSelect: {
    padding: '0.5rem',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    fontSize: '0.875rem',
  },
  addProgramButton: {
    backgroundColor: '#10b981',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    alignSelf: 'flex-start',
  },
  removeProgramButton: {
    backgroundColor: '#ef4444',
    color: 'white',
    padding: '0.5rem 0.75rem',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.75rem',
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
  error: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '200px',
    color: '#ef4444',
    fontSize: '1.125rem',
  },
};

export default InstituteProfile;