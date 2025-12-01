import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import Loading from '../components/ui/Loading';
import './Auth.css';

const Register = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    role: location.state?.role || 'student',
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
    
    // Clear errors when user types
    setError('');
    if (fieldErrors[name]) {
      setFieldErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }

    // Real-time validation for specific fields
    if (name === 'fullName') {
      validateName(value);
    } else if (name === 'phone') {
      validatePhone(value);
    } else if (name === 'email') {
      validateEmail(value);
    }
  };

  const validateName = (name) => {
    const nameRegex = /^[A-Za-z\s]+$/;
    if (!name.trim()) {
      setFieldErrors(prev => ({ ...prev, fullName: 'Full name is required' }));
      return false;
    }
    if (name.length < 2) {
      setFieldErrors(prev => ({ ...prev, fullName: 'Name must be at least 2 characters long' }));
      return false;
    }
    if (!nameRegex.test(name)) {
      setFieldErrors(prev => ({ ...prev, fullName: 'Name can only contain letters and spaces' }));
      return false;
    }
    if (name.length > 50) {
      setFieldErrors(prev => ({ ...prev, fullName: 'Name must be less than 50 characters' }));
      return false;
    }
    setFieldErrors(prev => ({ ...prev, fullName: '' }));
    return true;
  };

  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      setFieldErrors(prev => ({ ...prev, email: 'Email address is required' }));
      return false;
    }
    if (!emailRegex.test(email)) {
      setFieldErrors(prev => ({ ...prev, email: 'Please enter a valid email address' }));
      return false;
    }
    setFieldErrors(prev => ({ ...prev, email: '' }));
    return true;
  };

  const validatePhone = (phone) => {
    const phoneRegex = /^\+?[\d\s-()]{10,}$/;
    if (!phone) {
      setFieldErrors(prev => ({ ...prev, phone: 'Phone number is required' }));
      return false;
    }
    if (!phoneRegex.test(phone)) {
      setFieldErrors(prev => ({ ...prev, phone: 'Please enter a valid phone number' }));
      return false;
    }
    setFieldErrors(prev => ({ ...prev, phone: '' }));
    return true;
  };

  const validatePassword = (password) => {
    if (!password) {
      setFieldErrors(prev => ({ ...prev, password: 'Password is required' }));
      return false;
    }
    if (password.length < 6) {
      setFieldErrors(prev => ({ ...prev, password: 'Password must be at least 6 characters long' }));
      return false;
    }
    if (password.length > 128) {
      setFieldErrors(prev => ({ ...prev, password: 'Password must be less than 128 characters' }));
      return false;
    }
    setFieldErrors(prev => ({ ...prev, password: '' }));
    return true;
  };

  const validateConfirmPassword = (confirmPassword) => {
    if (!confirmPassword) {
      setFieldErrors(prev => ({ ...prev, confirmPassword: 'Please confirm your password' }));
      return false;
    }
    if (confirmPassword !== formData.password) {
      setFieldErrors(prev => ({ ...prev, confirmPassword: 'Passwords do not match' }));
      return false;
    }
    setFieldErrors(prev => ({ ...prev, confirmPassword: '' }));
    return true;
  };

  const validateForm = () => {
    const validations = [
      validateName(formData.fullName),
      validateEmail(formData.email),
      validatePhone(formData.phone),
      validatePassword(formData.password),
      validateConfirmPassword(formData.confirmPassword)
    ];

    return validations.every(validation => validation === true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    console.log('🚀 Starting registration process...');
    
    if (!validateForm()) {
      setError('Please fix the errors in the form before submitting.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      console.log('📝 Form data:', formData);

      // Step 1: Create user in Firebase Auth
      console.log('🔐 Creating user in Firebase Auth...');
      const userCredential = await createUserWithEmailAndPassword(
        auth, 
        formData.email, 
        formData.password
      );

      const user = userCredential.user;
      console.log('✅ Firebase Auth user created:', user.uid);

      // Step 2: Update user profile with display name
      console.log('👤 Updating user profile...');
      await updateProfile(user, {
        displayName: formData.fullName.trim()
      });
      console.log('✅ User profile updated');

      // Step 3: Create user document in Firestore
      console.log('💾 Creating user document in Firestore...');
      const userData = {
        uid: user.uid,
        email: formData.email.toLowerCase().trim(),
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        role: formData.role,
        status: formData.role === 'student' ? 'approved' : 'pending', // Students auto-approved, others need approval
        createdAt: new Date(),
        updatedAt: new Date(),
        emailVerified: false
      };

      await setDoc(doc(db, 'users', user.uid), userData);
      console.log('✅ User document created in Firestore');

      // Step 4: Create role-specific document
      console.log(`🎭 Creating ${formData.role}-specific document...`);
      const roleSpecificData = {
        uid: user.uid,
        email: formData.email.toLowerCase().trim(),
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        status: formData.role === 'student' ? 'approved' : 'pending',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // Add role-specific fields
      if (formData.role === 'institute') {
        roleSpecificData.institutionName = formData.fullName.trim();
        roleSpecificData.location = '';
        roleSpecificData.description = '';
      } else if (formData.role === 'company') {
        roleSpecificData.companyName = formData.fullName.trim();
        roleSpecificData.industry = '';
        roleSpecificData.description = '';
      } else if (formData.role === 'student') {
        roleSpecificData.highSchoolGrades = 0;
        roleSpecificData.isGraduate = false;
        roleSpecificData.certificates = [];
      }

      await setDoc(doc(db, `${formData.role}s`, user.uid), roleSpecificData);
      console.log(`✅ ${formData.role}-specific document created`);

      console.log('🎉 Registration completed successfully!');
      
      // Show success message based on role
      let successMessage = `Registration successful! Welcome, ${formData.fullName}. `;
      
      if (formData.role === 'student') {
        successMessage += 'You can now login and start exploring courses.';
        navigate('/login', { state: { role: formData.role } });
      } else {
        successMessage += 'Your account is pending approval. You will be notified once approved.';
        navigate('/login', { state: { role: formData.role, pendingApproval: true } });
      }
      
      alert(successMessage);

    } catch (error) {
      console.error('❌ Registration error:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      
      let errorMessage = 'Registration failed. Please try again.';
      
      switch (error.code) {
        case 'auth/email-already-in-use':
          errorMessage = 'This email is already registered. Please use a different email or login.';
          break;
        case 'auth/invalid-email':
          errorMessage = 'Please enter a valid email address.';
          break;
        case 'auth/weak-password':
          errorMessage = 'Password is too weak. Please use a stronger password.';
          break;
        case 'auth/network-request-failed':
          errorMessage = 'Network error. Please check your internet connection.';
          break;
        case 'permission-denied':
          errorMessage = 'Database permission denied. Please contact support.';
          break;
        default:
          errorMessage = error.message || 'Registration failed. Please try again.';
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const roles = [
    { value: 'student', label: 'Student' },
    { value: 'institute', label: 'Institute' },
    { value: 'company', label: 'Company' }
    // Admin role removed - admins should be created manually
  ];

  if (loading) {
    return <Loading text="Creating your account..." />;
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1>Join CareerGuide</h1>
          <p>Create your account as {formData.role}</p>
        </div>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          {/* Role Selection */}
          <div className="form-group">
            <label className="form-label">I am a:</label>
            <div className="role-selection">
              {roles.map((role) => (
                <button
                  key={role.value}
                  type="button"
                  className={`role-button ${formData.role === role.value ? 'active' : ''}`}
                  onClick={() => setFormData({ ...formData, role: role.value })}
                >
                  {role.label}
                </button>
              ))}
            </div>
          </div>

          {/* Full Name */}
          <div className="form-group">
            <label htmlFor="fullName" className="form-label">
              Full Name {formData.role === 'institute' ? '(Institution Name)' : formData.role === 'company' ? '(Company Name)' : ''}
            </label>
            <input
              type="text"
              id="fullName"
              name="fullName"
              value={formData.fullName}
              onChange={handleChange}
              className={`form-input ${fieldErrors.fullName ? 'input-error' : ''}`}
              placeholder={
                formData.role === 'institute' ? 'Enter institution name' :
                formData.role === 'company' ? 'Enter company name' :
                'Enter your full name'
              }
              required
              disabled={loading}
              maxLength="50"
            />
            {fieldErrors.fullName && (
              <span className="field-error">{fieldErrors.fullName}</span>
            )}
          </div>

          {/* Email Address */}
          <div className="form-group">
            <label htmlFor="email" className="form-label">
              Email Address
            </label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className={`form-input ${fieldErrors.email ? 'input-error' : ''}`}
              placeholder="Enter your email address"
              required
              disabled={loading}
            />
            {fieldErrors.email && (
              <span className="field-error">{fieldErrors.email}</span>
            )}
          </div>

          {/* Phone Number */}
          <div className="form-group">
            <label htmlFor="phone" className="form-label">
              Phone Number
            </label>
            <input
              type="tel"
              id="phone"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className={`form-input ${fieldErrors.phone ? 'input-error' : ''}`}
              placeholder="+26651234567"
              required
              disabled={loading}
            />
            {fieldErrors.phone && (
              <span className="field-error">{fieldErrors.phone}</span>
            )}
          </div>

          {/* Password */}
          <div className="form-group">
            <label htmlFor="password" className="form-label">
              Password
            </label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className={`form-input ${fieldErrors.password ? 'input-error' : ''}`}
              placeholder="Enter your password (min 6 characters)"
              required
              minLength="6"
              maxLength="128"
              disabled={loading}
            />
            {fieldErrors.password && (
              <span className="field-error">{fieldErrors.password}</span>
            )}
          </div>

          {/* Confirm Password */}
          <div className="form-group">
            <label htmlFor="confirmPassword" className="form-label">
              Confirm Password
            </label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              className={`form-input ${fieldErrors.confirmPassword ? 'input-error' : ''}`}
              placeholder="Confirm your password"
              required
              disabled={loading}
            />
            {fieldErrors.confirmPassword && (
              <span className="field-error">{fieldErrors.confirmPassword}</span>
            )}
          </div>

          {/* Approval Notice */}
          {formData.role !== 'student' && (
            <div className="approval-notice">
              ⏳ Your {formData.role} account will require admin approval before you can access all features.
            </div>
          )}

          <button 
            type="submit" 
            className="auth-button" 
            disabled={loading}
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            Already have an account?{' '}
            <span 
              className="auth-link" 
              onClick={() => navigate('/login')}
            >
              Login here
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;