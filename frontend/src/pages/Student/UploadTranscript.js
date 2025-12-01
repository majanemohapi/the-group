import React, { useState } from 'react';
import { studentAPI } from '../../services/api';
import Loading from '../../components/ui/Loading';

const UploadTranscript = ({ studentId, onTranscriptUpload }) => {
  const [formData, setFormData] = useState({
    gpa: '',
    degree: '',
    institution: '',
    graduationYear: '',
    courses: [
      { name: '', grade: '' }
    ]
  });
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);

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

  const handleCourseChange = (index, field, value) => {
    const newCourses = [...formData.courses];
    newCourses[index][field] = value;
    setFormData(prev => ({
      ...prev,
      courses: newCourses
    }));
  };

  const addCourse = () => {
    setFormData(prev => ({
      ...prev,
      courses: [...prev.courses, { name: '', grade: '' }]
    }));
  };

  const removeCourse = (index) => {
    if (formData.courses.length > 1) {
      const newCourses = formData.courses.filter((_, i) => i !== index);
      setFormData(prev => ({
        ...prev,
        courses: newCourses
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.gpa || formData.gpa < 0 || formData.gpa > 4.0) {
      newErrors.gpa = 'GPA must be between 0.0 and 4.0';
    }

    if (!formData.degree.trim()) {
      newErrors.degree = 'Degree name is required';
    }

    if (!formData.institution.trim()) {
      newErrors.institution = 'Institution name is required';
    }

    if (!formData.graduationYear || formData.graduationYear < 1900 || formData.graduationYear > new Date().getFullYear()) {
      newErrors.graduationYear = 'Please enter a valid graduation year';
    }

    // Validate courses
    formData.courses.forEach((course, index) => {
      if (!course.name.trim()) {
        newErrors[`course_${index}_name`] = 'Course name is required';
      }
      if (!course.grade || course.grade < 0 || course.grade > 100) {
        newErrors[`course_${index}_grade`] = 'Grade must be between 0 and 100';
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      await studentAPI.uploadTranscript(studentId, formData);
      setUploadSuccess(true);
      alert('Transcript uploaded successfully! You can now access job opportunities.');
      
      // Notify parent component
      onTranscriptUpload && onTranscriptUpload();
      
      // Reset form after successful upload
      setTimeout(() => {
        setFormData({
          gpa: '',
          degree: '',
          institution: '',
          graduationYear: '',
          courses: [{ name: '', grade: '' }]
        });
        setUploadSuccess(false);
      }, 3000);
    } catch (error) {
      alert('Failed to upload transcript. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (uploadSuccess) {
    return (
      <div style={styles.successContainer}>
        <div style={styles.successMessage}>
          <h2 style={styles.successTitle}>🎓 Transcript Uploaded Successfully!</h2>
          <p style={styles.successText}>
            Your academic transcript has been verified and uploaded to your profile.
            You can now access job opportunities that match your qualifications.
          </p>
          <div style={styles.successBenefits}>
            <h3 style={styles.benefitsTitle}>What's Next?</h3>
            <ul style={styles.benefitsList}>
              <li>✅ Access to all job opportunities</li>
              <li>🎯 Automatic job matching based on your qualifications</li>
              <li>📧 Notifications for new relevant job postings</li>
              <li>💼 Apply to positions that match your skills</li>
            </ul>
          </div>
          <button
            style={styles.continueButton}
            onClick={() => setUploadSuccess(false)}
          >
            Upload Another Transcript
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 style={styles.title}>Upload Academic Transcript</h2>
      <p style={styles.subtitle}>
        Upload your official transcript to unlock job opportunities and complete your student profile.
      </p>

      <div style={styles.uploadInfo}>
        <h3 style={styles.infoTitle}>Why Upload Your Transcript?</h3>
        <ul style={styles.infoList}>
          <li>🔓 <strong>Unlock Job Opportunities:</strong> Access the full job portal</li>
          <li>🎯 <strong>Better Job Matching:</strong> Get matched with jobs that fit your qualifications</li>
          <li>📊 <strong>Qualification Verification:</strong> Companies can verify your academic achievements</li>
          <li>🚀 <strong>Career Advancement:</strong> Start your professional career journey</li>
        </ul>
      </div>

      <form onSubmit={handleSubmit} style={styles.form}>
        <div style={styles.formSection}>
          <h3 style={styles.sectionTitle}>Academic Information</h3>
          
          <div style={styles.formRow}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Degree/Certificate Name *</label>
              <input
                type="text"
                name="degree"
                value={formData.degree}
                onChange={handleInputChange}
                style={{
                  ...styles.input,
                  ...(errors.degree && styles.inputError)
                }}
                placeholder="e.g., Bachelor of Science in Computer Science"
              />
              {errors.degree && <span style={styles.errorText}>{errors.degree}</span>}
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Institution *</label>
              <input
                type="text"
                name="institution"
                value={formData.institution}
                onChange={handleInputChange}
                style={{
                  ...styles.input,
                  ...(errors.institution && styles.inputError)
                }}
                placeholder="e.g., National University of Lesotho"
              />
              {errors.institution && <span style={styles.errorText}>{errors.institution}</span>}
            </div>
          </div>

          <div style={styles.formRow}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Graduation Year *</label>
              <input
                type="number"
                name="graduationYear"
                value={formData.graduationYear}
                onChange={handleInputChange}
                style={{
                  ...styles.input,
                  ...(errors.graduationYear && styles.inputError)
                }}
                placeholder="e.g., 2024"
                min="1900"
                max={new Date().getFullYear()}
              />
              {errors.graduationYear && <span style={styles.errorText}>{errors.graduationYear}</span>}
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Cumulative GPA *</label>
              <input
                type="number"
                name="gpa"
                value={formData.gpa}
                onChange={handleInputChange}
                style={{
                  ...styles.input,
                  ...(errors.gpa && styles.inputError)
                }}
                placeholder="0.0 - 4.0"
                min="0"
                max="4.0"
                step="0.1"
              />
              {errors.gpa && <span style={styles.errorText}>{errors.gpa}</span>}
            </div>
          </div>
        </div>

        <div style={styles.formSection}>
          <h3 style={styles.sectionTitle}>Course Grades</h3>
          <p style={styles.sectionSubtitle}>
            Add your major courses and their grades (optional but recommended for better job matching)
          </p>

          {formData.courses.map((course, index) => (
            <div key={index} style={styles.courseRow}>
              <div style={styles.courseInputs}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Course Name</label>
                  <input
                    type="text"
                    value={course.name}
                    onChange={(e) => handleCourseChange(index, 'name', e.target.value)}
                    style={{
                      ...styles.input,
                      ...(errors[`course_${index}_name`] && styles.inputError)
                    }}
                    placeholder="e.g., Data Structures and Algorithms"
                  />
                  {errors[`course_${index}_name`] && (
                    <span style={styles.errorText}>{errors[`course_${index}_name`]}</span>
                  )}
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Grade (%)</label>
                  <input
                    type="number"
                    value={course.grade}
                    onChange={(e) => handleCourseChange(index, 'grade', e.target.value)}
                    style={{
                      ...styles.input,
                      ...(errors[`course_${index}_grade`] && styles.inputError)
                    }}
                    placeholder="0 - 100"
                    min="0"
                    max="100"
                  />
                  {errors[`course_${index}_grade`] && (
                    <span style={styles.errorText}>{errors[`course_${index}_grade`]}</span>
                  )}
                </div>
              </div>

              {formData.courses.length > 1 && (
                <button
                  type="button"
                  style={styles.removeButton}
                  onClick={() => removeCourse(index)}
                >
                  Remove
                </button>
              )}
            </div>
          ))}

          <button
            type="button"
            style={styles.addButton}
            onClick={addCourse}
          >
            + Add Another Course
          </button>
        </div>

        <div style={styles.formActions}>
          <button
            type="submit"
            style={styles.submitButton}
            disabled={isLoading}
          >
            {isLoading ? (
              <Loading size="small" text="Uploading Transcript..." />
            ) : (
              'Upload Transcript & Unlock Jobs'
            )}
          </button>
        </div>
      </form>

      <div style={styles.privacyNotice}>
        <h4 style={styles.privacyTitle}>🔒 Privacy & Security</h4>
        <p style={styles.privacyText}>
          Your transcript information is securely stored and only shared with companies 
          when you apply for jobs. We use industry-standard encryption to protect your data.
        </p>
      </div>
    </div>
  );
};

const styles = {
  title: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    marginBottom: '0.5rem',
    color: '#1f2937',
  },
  subtitle: {
    color: '#6b7280',
    marginBottom: '2rem',
  },
  uploadInfo: {
    backgroundColor: '#f0f9ff',
    padding: '1.5rem',
    borderRadius: '8px',
    border: '1px solid #e0f2fe',
    marginBottom: '2rem',
  },
  infoTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#0369a1',
  },
  infoList: {
    color: '#0c4a6e',
    lineHeight: '1.6',
  },
  form: {
    maxWidth: '800px',
  },
  formSection: {
    marginBottom: '2rem',
    padding: '1.5rem',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    backgroundColor: '#f9fafb',
  },
  sectionTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#374151',
  },
  sectionSubtitle: {
    color: '#6b7280',
    marginBottom: '1rem',
    fontSize: '0.875rem',
  },
  formRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '1rem',
    marginBottom: '1rem',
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
  courseRow: {
    display: 'flex',
    gap: '1rem',
    alignItems: 'flex-end',
    marginBottom: '1rem',
    padding: '1rem',
    backgroundColor: 'white',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
  },
  courseInputs: {
    display: 'grid',
    gridTemplateColumns: '2fr 1fr',
    gap: '1rem',
    flex: 1,
  },
  addButton: {
    backgroundColor: 'transparent',
    color: '#667eea',
    border: '1px dashed #667eea',
    padding: '0.75rem 1.5rem',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    width: '100%',
  },
  removeButton: {
    backgroundColor: '#ef4444',
    color: 'white',
    border: 'none',
    padding: '0.75rem 1rem',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
    whiteSpace: 'nowrap',
  },
  formActions: {
    textAlign: 'center',
    marginTop: '2rem',
  },
  submitButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '1rem 2rem',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '1.125rem',
    fontWeight: '600',
    minWidth: '300px',
  },
  privacyNotice: {
    backgroundColor: '#f8fafc',
    padding: '1rem',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
    marginTop: '2rem',
    textAlign: 'center',
  },
  privacyTitle: {
    fontSize: '1rem',
    fontWeight: '600',
    marginBottom: '0.5rem',
    color: '#374151',
  },
  privacyText: {
    color: '#6b7280',
    fontSize: '0.875rem',
    margin: 0,
  },
  successContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '400px',
  },
  successMessage: {
    textAlign: 'center',
    backgroundColor: 'white',
    padding: '2rem',
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
    maxWidth: '500px',
    width: '100%',
  },
  successTitle: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    marginBottom: '1rem',
    color: '#059669',
  },
  successText: {
    color: '#6b7280',
    marginBottom: '2rem',
    lineHeight: '1.6',
  },
  successBenefits: {
    textAlign: 'left',
    marginBottom: '2rem',
  },
  benefitsTitle: {
    fontSize: '1.125rem',
    fontWeight: '600',
    marginBottom: '1rem',
    color: '#374151',
  },
  benefitsList: {
    color: '#374151',
    lineHeight: '1.6',
  },
  continueButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '0.75rem 2rem',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '1rem',
    fontWeight: '600',
  },
};

export default UploadTranscript;