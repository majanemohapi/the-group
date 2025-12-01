import React, { useState, useEffect } from 'react';
import { auth, db } from '../../firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  updateDoc, 
  doc, 
  getDoc 
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../../components/ui/Loading';

const ManageCourses = ({ instituteId, onCoursesUpdate }) => {
  const [courses, setCourses] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    duration: '',
    minimumGrade: '',
    fees: '',
    facultyId: ''
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadData(currentUser.uid);
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const loadData = async (currentInstituteId) => {
    try {
      setLoading(true);
      
      // Load courses for this institute only
      const coursesQuery = query(
        collection(db, 'courses'),
        where('institutionId', '==', currentInstituteId)
      );
      
      const coursesSnapshot = await getDocs(coursesQuery);
      const coursesData = coursesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Load faculties for this institute only
      const facultiesQuery = query(
        collection(db, 'faculties'),
        where('institutionId', '==', currentInstituteId)
      );
      
      const facultiesSnapshot = await getDocs(facultiesQuery);
      const facultiesData = facultiesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setCourses(coursesData);
      setFaculties(facultiesData);
    } catch (error) {
      console.error('Error loading data:', error);
      alert('Failed to load courses and faculties');
    } finally {
      setLoading(false);
    }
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

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Course name is required';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Course description is required';
    }

    if (!formData.duration.trim()) {
      newErrors.duration = 'Duration is required';
    }

    if (!formData.minimumGrade || formData.minimumGrade < 0 || formData.minimumGrade > 4.0) {
      newErrors.minimumGrade = 'Minimum grade must be between 0.0 and 4.0';
    }

    if (!formData.facultyId) {
      newErrors.facultyId = 'Please select a faculty';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    if (!user) {
      alert('Please log in to add courses');
      return;
    }

    setSaving(true);
    try {
      const courseData = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        duration: formData.duration.trim(),
        minimumGrade: parseFloat(formData.minimumGrade),
        fees: formData.fees ? parseFloat(formData.fees) : 0,
        facultyId: formData.facultyId,
        institutionId: user.uid,
        status: 'active',
        createdAt: new Date(),
        createdBy: user.uid
      };

      // Add course to Firestore
      const courseRef = await addDoc(collection(db, 'courses'), courseData);
      
      // Get faculty name for display
      const faculty = faculties.find(f => f.id === formData.facultyId);
      
      const newCourse = {
        id: courseRef.id,
        ...courseData,
        facultyName: faculty?.name
      };
      
      setCourses(prev => [...prev, newCourse]);
      
      // Notify parent component
      onCoursesUpdate && onCoursesUpdate();
      
      alert('Course added successfully!');
      setShowAddForm(false);
      setFormData({
        name: '',
        description: '',
        duration: '',
        minimumGrade: '',
        fees: '',
        facultyId: ''
      });
    } catch (error) {
      console.error('Error adding course:', error);
      alert('Failed to add course. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (courseId, newStatus) => {
    if (!user) {
      alert('Please log in to update course status');
      return;
    }

    try {
      // Verify course belongs to this institute
      const courseDoc = await getDoc(doc(db, 'courses', courseId));
      if (!courseDoc.exists()) {
        alert('Course not found');
        return;
      }

      const courseData = courseDoc.data();
      if (courseData.institutionId !== user.uid) {
        alert('Access denied: You can only manage your own courses');
        return;
      }

      // Update course status in Firestore
      await updateDoc(doc(db, 'courses', courseId), {
        status: newStatus,
        updatedAt: new Date()
      });

      // Update local state
      setCourses(prev => prev.map(course =>
        course.id === courseId ? { ...course, status: newStatus } : course
      ));

      // Notify parent component
      onCoursesUpdate && onCoursesUpdate();

      alert(`Course ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully`);
    } catch (error) {
      console.error('Error updating course status:', error);
      alert('Failed to update course status. Please try again.');
    }
  };

  const handleEditCourse = async (courseId) => {
    // For now, show a simple edit alert
    // In a real implementation, you would show an edit form
    const course = courses.find(c => c.id === courseId);
    alert(`Edit functionality for "${course.name}" would open an edit form here.`);
  };

  const handleViewApplicants = async (courseId) => {
    // This would navigate to the applications view for this course
    const course = courses.find(c => c.id === courseId);
    alert(`Would navigate to applications view for "${course.name}"`);
  };

  if (loading) {
    return <Loading text="Loading courses..." />;
  }

  if (!user) {
    return (
      <div style={styles.error}>
        <h2>Please log in to manage courses</h2>
      </div>
    );
  }

  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>Manage Courses</h2>
        <button
          style={styles.addButton}
          onClick={() => setShowAddForm(true)}
        >
          Add New Course
        </button>
      </div>

      {showAddForm && (
        <div style={styles.formOverlay}>
          <div style={styles.formContainer}>
            <div style={styles.formHeader}>
              <h3 style={styles.formTitle}>Add New Course</h3>
              <button
                style={styles.closeButton}
                onClick={() => setShowAddForm(false)}
              >
                ×
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Course Name *</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  style={{
                    ...styles.input,
                    ...(errors.name && styles.inputError)
                  }}
                  placeholder="e.g., Computer Science"
                />
                {errors.name && <span style={styles.errorText}>{errors.name}</span>}
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Description *</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  style={{
                    ...styles.textarea,
                    ...(errors.description && styles.inputError)
                  }}
                  placeholder="Course description and overview"
                  rows="3"
                />
                {errors.description && <span style={styles.errorText}>{errors.description}</span>}
              </div>

              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Duration *</label>
                  <input
                    type="text"
                    name="duration"
                    value={formData.duration}
                    onChange={handleInputChange}
                    style={{
                      ...styles.input,
                      ...(errors.duration && styles.inputError)
                    }}
                    placeholder="e.g., 4 years"
                  />
                  {errors.duration && <span style={styles.errorText}>{errors.duration}</span>}
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Minimum Grade *</label>
                  <input
                    type="number"
                    name="minimumGrade"
                    value={formData.minimumGrade}
                    onChange={handleInputChange}
                    style={{
                      ...styles.input,
                      ...(errors.minimumGrade && styles.inputError)
                    }}
                    placeholder="0.0 - 4.0"
                    min="0"
                    max="4.0"
                    step="0.1"
                  />
                  {errors.minimumGrade && <span style={styles.errorText}>{errors.minimumGrade}</span>}
                </div>
              </div>

              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Fees (LSL)</label>
                  <input
                    type="number"
                    name="fees"
                    value={formData.fees}
                    onChange={handleInputChange}
                    style={styles.input}
                    placeholder="Annual fees"
                    min="0"
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Faculty *</label>
                  <select
                    name="facultyId"
                    value={formData.facultyId}
                    onChange={handleInputChange}
                    style={{
                      ...styles.select,
                      ...(errors.facultyId && styles.inputError)
                    }}
                  >
                    <option value="">Select Faculty</option>
                    {faculties.map(faculty => (
                      <option key={faculty.id} value={faculty.id}>
                        {faculty.name}
                      </option>
                    ))}
                  </select>
                  {errors.facultyId && <span style={styles.errorText}>{errors.facultyId}</span>}
                </div>
              </div>

              <div style={styles.formActions}>
                <button
                  type="submit"
                  style={styles.submitButton}
                  disabled={saving}
                >
                  {saving ? <Loading size="small" text="" /> : 'Add Course'}
                </button>
                <button
                  type="button"
                  style={styles.cancelButton}
                  onClick={() => setShowAddForm(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div style={styles.coursesList}>
        {courses.length === 0 ? (
          <div style={styles.noData}>
            <h3 style={styles.noDataTitle}>No Courses Found</h3>
            <p>You haven't created any courses yet.</p>
            <p>Start by adding your first course offering!</p>
            <button
              style={styles.noDataButton}
              onClick={() => setShowAddForm(true)}
            >
              Add Your First Course
            </button>
          </div>
        ) : (
          <div style={styles.coursesGrid}>
            {courses.map(course => (
              <div key={course.id} style={styles.courseCard}>
                <div style={styles.courseHeader}>
                  <div>
                    <h3 style={styles.courseName}>{course.name}</h3>
                    <p style={styles.courseFaculty}>{course.facultyName || 'No Faculty Assigned'}</p>
                  </div>
                  <span
                    style={{
                      ...styles.statusBadge,
                      backgroundColor: course.status === 'active' ? '#10b981' : '#6b7280'
                    }}
                  >
                    {course.status.toUpperCase()}
                  </span>
                </div>

                <p style={styles.courseDescription}>{course.description}</p>

                <div style={styles.courseDetails}>
                  <div style={styles.detailItem}>
                    <strong>Duration:</strong> {course.duration}
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Min Grade:</strong> {course.minimumGrade}
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Fees:</strong> LSL {course.fees?.toLocaleString() || 'Not specified'}
                  </div>
                  <div style={styles.detailItem}>
                    <strong>Applications:</strong> {course.applicationCount || 0}
                  </div>
                </div>

                <div style={styles.courseActions}>
                  <button
                    style={
                      course.status === 'active' 
                        ? styles.deactivateButton 
                        : styles.activateButton
                    }
                    onClick={() => handleStatusChange(
                      course.id, 
                      course.status === 'active' ? 'inactive' : 'active'
                    )}
                  >
                    {course.status === 'active' ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    style={styles.editButton}
                    onClick={() => handleEditCourse(course.id)}
                  >
                    Edit
                  </button>
                  <button
                    style={styles.viewApplicantsButton}
                    onClick={() => handleViewApplicants(course.id)}
                  >
                    View Applications
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {faculties.length === 0 && (
        <div style={styles.warningSection}>
          <h3 style={styles.warningTitle}>⚠️ No Faculties Found</h3>
          <p>You need to create faculties before adding courses.</p>
          <p>Please contact the admin to set up faculties for your institution.</p>
        </div>
      )}

      <div style={styles.helpSection}>
        <h3 style={styles.helpTitle}>Course Management Guide</h3>
        <ul style={styles.helpList}>
          <li>✅ <strong>Active</strong> courses are visible to students and accept applications</li>
          <li>❌ <strong>Inactive</strong> courses are hidden from students</li>
          <li>📊 Set appropriate minimum grades to filter qualified students</li>
          <li>🎓 Ensure course information is accurate and up-to-date</li>
          <li>🏫 Each course must be assigned to a faculty</li>
        </ul>
      </div>
    </div>
  );
};

const styles = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '2rem',
  },
  title: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    color: '#1f2937',
    margin: 0,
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
  },
  formHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1.5rem',
  },
  formTitle: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    color: '#1f2937',
    margin: 0,
  },
  closeButton: {
    backgroundColor: 'transparent',
    border: 'none',
    fontSize: '1.5rem',
    cursor: 'pointer',
    color: '#6b7280',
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
    minHeight: '80px',
  },
  select: {
    width: '100%',
    padding: '0.75rem',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '0.875rem',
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
    marginTop: '1.5rem',
  },
  submitButton: {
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
  coursesList: {
    marginTop: '2rem',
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
  noDataButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '0.75rem 1.5rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    marginTop: '1rem',
  },
  coursesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))',
    gap: '1.5rem',
  },
  courseCard: {
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '1.5rem',
    backgroundColor: 'white',
  },
  courseHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '1rem',
  },
  courseName: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    margin: '0 0 0.5rem 0',
    color: '#1f2937',
  },
  courseFaculty: {
    color: '#667eea',
    fontWeight: '500',
    margin: 0,
    fontSize: '0.875rem',
  },
  statusBadge: {
    color: 'white',
    padding: '0.25rem 0.75rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: '600',
  },
  courseDescription: {
    color: '#6b7280',
    marginBottom: '1rem',
    lineHeight: '1.5',
  },
  courseDetails: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
    gap: '0.75rem',
    marginBottom: '1.5rem',
    padding: '1rem',
    backgroundColor: '#f8fafc',
    borderRadius: '6px',
  },
  detailItem: {
    color: '#4b5563',
    fontSize: '0.875rem',
  },
  courseActions: {
    display: 'flex',
    gap: '0.75rem',
    flexWrap: 'wrap',
  },
  activateButton: {
    backgroundColor: '#10b981',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  deactivateButton: {
    backgroundColor: '#f59e0b',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  editButton: {
    backgroundColor: '#6b7280',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  viewApplicantsButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  warningSection: {
    backgroundColor: '#fef3c7',
    border: '1px solid #f59e0b',
    borderRadius: '8px',
    padding: '1.5rem',
    marginTop: '2rem',
  },
  warningTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '0.5rem',
    color: '#92400e',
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

export default ManageCourses;