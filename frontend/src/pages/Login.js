import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import Loading from '../components/ui/Loading';
import './Auth.css';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    console.log('🚀 Starting login process...');
    
    if (!formData.email || !formData.password) {
      setError('Please enter both email and password');
      return;
    }

    setLoading(true);
    setError('');

    try {
      console.log('📝 Login attempt with email:', formData.email);

      // Step 1: Sign in with Firebase Auth
      console.log('🔐 Signing in with Firebase Auth...');
      const userCredential = await signInWithEmailAndPassword(
        auth, 
        formData.email, 
        formData.password
      );

      const user = userCredential.user;
      console.log('✅ Firebase Auth sign-in successful:', user.uid);
      console.log('👤 User data:', {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        emailVerified: user.emailVerified
      });

      // Step 2: Get user role from Firestore
      console.log('💾 Fetching user role from Firestore...');
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      
      if (!userDoc.exists()) {
        console.error('❌ No user document found in Firestore for uid:', user.uid);
        setError('User profile not found. Please contact support.');
        await auth.signOut(); // Sign out since profile is incomplete
        return;
      }

      const userData = userDoc.data();
      console.log('✅ User data from Firestore:', userData);
      
      const userRole = userData.role;
      console.log('🎭 User role:', userRole);

      // Step 3: Store user data in localStorage
      const userSessionData = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        role: userRole,
        emailVerified: user.emailVerified
      };
      
      localStorage.setItem('user', JSON.stringify(userSessionData));
      console.log('💾 User session stored in localStorage');

      console.log('🎉 Login completed successfully!');
      console.log('📍 Redirecting to:', `/${userRole}`);

      // Step 4: Redirect based on role
      navigate(`/${userRole}`, { 
        replace: true,
        state: { from: location.state?.from } 
      });

    } catch (error) {
      console.error('❌ Login error:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      
      let errorMessage = 'Login failed. Please try again.';
      
      switch (error.code) {
        case 'auth/user-not-found':
          errorMessage = 'No account found with this email. Please register first.';
          break;
        case 'auth/wrong-password':
          errorMessage = 'Incorrect password. Please try again.';
          break;
        case 'auth/invalid-email':
          errorMessage = 'Please enter a valid email address.';
          break;
        case 'auth/invalid-credential':
          errorMessage = 'Invalid email or password. Please try again.';
          break;
        case 'auth/too-many-requests':
          errorMessage = 'Too many failed attempts. Please try again later.';
          break;
        case 'auth/network-request-failed':
          errorMessage = 'Network error. Please check your internet connection.';
          break;
        default:
          errorMessage = error.message || 'Login failed. Please try again.';
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterRedirect = () => {
    const role = location.state?.role || 'student';
    navigate('/register', { state: { role } });
  };

  if (loading) {
    return <Loading text="Signing you in..." />;
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1>Welcome Back</h1>
          <p>Sign in to your CareerGuide account</p>
        </div>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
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
              className="form-input"
              placeholder="Enter your email address"
              required
              disabled={loading}
            />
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
              className="form-input"
              placeholder="Enter your password"
              required
              disabled={loading}
            />
          </div>

          <button 
            type="submit" 
            className="auth-button" 
            disabled={loading}
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            Don't have an account?{' '}
            <span 
              className="auth-link" 
              onClick={handleRegisterRedirect}
            >
              Register here
            </span>
          </p>
        </div>

        {/* Demo credentials hint */}
        <div style={{ 
          marginTop: '20px', 
          padding: '10px', 
          backgroundColor: '#f0f8ff', 
          borderRadius: '6px',
          fontSize: '0.8rem',
          color: '#666',
          textAlign: 'center'
        }}>
          <strong>Demo:</strong> Use the email and password you just registered with
        </div>
      </div>
    </div>
  );
};

export default Login;