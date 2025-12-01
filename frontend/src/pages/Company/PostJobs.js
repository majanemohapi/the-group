import React, { useState } from 'react';
import { companyAPI } from '../../services/api';
import Loading from '../../components/ui/Loading';

const PostJobs = ({ companyId, onJobPosted }) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    requirements: [''],
    minGPA: '',
    requiredCertificates: [''],
    minExperience: '',
    salary: '',
    location: ''
  });
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);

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

  const handleArrayChange = (field, index, value) => {
    const newArray = [...formData[field]];
    newArray[index] = value;
    setFormData(prev => ({
      ...prev,
      [field]: newArray
    }));
  };

  const addArrayField = (field) => {
    setFormData(prev => ({
      ...prev,
      [field]: [...prev[field], '']
    }));
  };

  const removeArrayField = (field, index) => {
    const newArray = formData[field].filter((_, i) => i !== index);
    setFormData(prev => ({
      ...prev,
      [field]: newArray
    }));
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Job title is required';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Job description is required';
    }

    if (!formData.location.trim()) {
      newErrors.location = 'Job location is required';
    }

    if (formData.minGPA && (formData.minGPA < 0 || formData.minGPA > 4.0)) {
      newErrors.minGPA = 'GPA must be between 0.0 and 4.0';
    }

    if (formData.minExperience && formData.minExperience < 0) {
      newErrors.minExperience = 'Experience cannot be negative';
    }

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
      // Filter out empty array values
      const submitData = {
        ...formData,
        requirements: formData.requirements.filter(req => req.trim() !== ''),
        requiredCertificates: formData.requiredCertificates.filter(cert => cert.trim() !== ''),
        minGPA: formData.minGPA || null,
        minExperience: formData.minExperience || 0,
        salary: formData.salary || null
      };

      await companyAPI.postJob(companyId, submitData);
      alert('Job posted successfully!');
      
      // Reset form
      setFormData({
        title: '',
        description: '',
        requirements: [''],
        minGPA: '',
        requiredCertificates: [''],
        minExperience: '',
        salary: '',
        location: ''
      });
      
      // Notify parent component
      onJobPosted && onJobPosted();
    } catch (error) {
      alert('Failed to post job. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <h2 style={styles.title}>Post New Job Opportunity</h2>
      <p style={styles.subtitle}>
        Fill in the job details below. The system will automatically match qualified students based on your requirements.
      </p>

      <form onSubmit={handleSubmit} style={styles.form}>
        {/* Basic Job Information */}
        <div style={styles.formSection}>
          <h3 style={styles.sectionTitle}>Basic Information</h3>
          
          <div style={styles.formGroup}>
            <label style={styles.label}>Job Title *</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleInputChange}
              style={{
                ...styles.input,
                ...(errors.title && styles.inputError)
              }}
              placeholder="e.g., Software Engineer, Marketing Intern"
            />
            {errors.title && <span style={styles.errorText}>{errors.title}</span>}
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Job Description *</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              style={{
                ...styles.textarea,
                ...(errors.description && styles.inputError)
              }}
              placeholder="Describe the job responsibilities, expectations, and what you're looking for in a candidate..."
              rows="4"
            />
            {errors.description && <span style={styles.errorText}>{errors.description}</span>}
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
              placeholder="e.g., Maseru, Lesotho or Remote"
            />
            {errors.location && <span style={styles.errorText}>{errors.location}</span>}
          </div>

          <div style={styles.formRow}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Salary (LSL)</label>
              <input
                type="number"
                name="salary"
                value={formData.salary}
                onChange={handleInputChange}
                style={styles.input}
                placeholder="Optional"
                min="0"
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Minimum Experience (Years)</label>
              <input
                type="number"
                name="minExperience"
                value={formData.minExperience}
                onChange={handleInputChange}
                style={{
                  ...styles.input,
                  ...(errors.minExperience && styles.inputError)
                }}
                placeholder="0"
                min="0"
                step="0.5"
              />
              {errors.minExperience && <span style={styles.errorText}>{errors.minExperience}</span>}
            </div>
          </div>
        </div>

        {/* Qualification Requirements */}
        <div style={styles.formSection}>
          <h3 style={styles.sectionTitle}>Qualification Requirements</h3>
          
          <div style={styles.formGroup}>
            <label style={styles.label}>Minimum GPA</label>
            <input
              type="number"
              name="minGPA"
              value={formData.minGPA}
              onChange={handleInputChange}
              style={{
                ...styles.input,
                ...(errors.minGPA && styles.inputError)
              }}
              placeholder="0.0 - 4.0 (Optional)"
              min="0"
              max="4.0"
              step="0.1"
            />
            {errors.minGPA && <span style={styles.errorText}>{errors.minGPA}</span>}
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Required Certificates</label>
            {formData.requiredCertificates.map((certificate, index) => (
              <div key={index} style={styles.arrayField}>
                <input
                  type="text"
                  value={certificate}
                  onChange={(e) => handleArrayChange('requiredCertificates', index, e.target.value)}
                  style={styles.input}
                  placeholder="e.g., Microsoft Certified, Google Analytics, etc."
                />
                {formData.requiredCertificates.length > 1 && (
                  <button
                    type="button"
                    style={styles.removeButton}
                    onClick={() => removeArrayField('requiredCertificates', index)}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              style={styles.addButton}
              onClick={() => addArrayField('requiredCertificates')}
            >
              + Add Certificate
            </button>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Job Requirements</label>
            {formData.requirements.map((requirement, index) => (
              <div key={index} style={styles.arrayField}>
                <input
                  type="text"
                  value={requirement}
                  onChange={(e) => handleArrayChange('requirements', index, e.target.value)}
                  style={styles.input}
                  placeholder="e.g., Proficient in JavaScript, Strong communication skills, etc."
                />
                {formData.requirements.length > 1 && (
                  <button
                    type="button"
                    style={styles.removeButton}
                    onClick={() => removeArrayField('requirements', index)}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              style={styles.addButton}
              onClick={() => addArrayField('requirements')}
            >
              + Add Requirement
            </button>
          </div>
        </div>

        <div style={styles.formActions}>
          <button
            type="submit"
            style={styles.submitButton}
            disabled={isLoading}
          >
            {isLoading ? <Loading size="small" text="" /> : 'Post Job'}
          </button>
          <button
            type="button"
            style={styles.cancelButton}
            onClick={() => {
              if (window.confirm('Are you sure you want to cancel? All unsaved changes will be lost.')) {
                setFormData({
                  title: '',
                  description: '',
                  requirements: [''],
                  minGPA: '',
                  requiredCertificates: [''],
                  minExperience: '',
                  salary: '',
                  location: ''
                });
              }
            }}
          >
            Clear Form
          </button>
        </div>
      </form>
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
  formGroup: {
    marginBottom: '1.5rem',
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
    minHeight: '100px',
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
    marginTop: '2rem',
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
};

export default PostJobs;