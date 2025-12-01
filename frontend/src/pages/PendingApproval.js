// frontend/src/pages/PendingApproval.js
import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import './Auth.css';

const PendingApproval = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const role = location.state?.role || 'user';

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate('/');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1>Account Pending Approval</h1>
          <div style={styles.icon}>⏳</div>
        </div>

        <div style={styles.content}>
          <p style={styles.message}>
            Your <strong>{role}</strong> account is currently pending admin approval.
          </p>
          
          <p style={styles.details}>
            You will receive an email notification once your account has been reviewed and approved. 
            This process typically takes 24-48 hours.
          </p>

          <div style={styles.notes}>
            <h3>What happens next?</h3>
            <ul style={styles.list}>
              <li>✅ Admin reviews your registration details</li>
              <li>✅ You'll receive an approval email</li>
              <li>✅ Full platform access will be granted</li>
              <li>✅ You can then login and use all features</li>
            </ul>
          </div>

          <div style={styles.actions}>
            <button
              onClick={handleLogout}
              style={styles.logoutButton}
            >
              Logout
            </button>
            <button
              onClick={() => navigate('/')}
              style={styles.homeButton}
            >
              Go to Homepage
            </button>
          </div>

          <div style={styles.contact}>
            <p>
              Questions? Contact support at{' '}
              <a href="mailto:support@careerguide.ls" style={styles.link}>
                support@careerguide.ls
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const styles = {
  content: {
    textAlign: 'center',
    padding: '2rem 0',
  },
  icon: {
    fontSize: '4rem',
    marginBottom: '1rem',
  },
  message: {
    fontSize: '1.2rem',
    color: '#4b5563',
    marginBottom: '1rem',
    lineHeight: '1.6',
  },
  details: {
    fontSize: '1rem',
    color: '#6b7280',
    marginBottom: '2rem',
    lineHeight: '1.6',
  },
  notes: {
    backgroundColor: '#f8fafc',
    padding: '1.5rem',
    borderRadius: '8px',
    marginBottom: '2rem',
    textAlign: 'left',
  },
  list: {
    color: '#4b5563',
    lineHeight: '1.8',
    margin: '0',
    paddingLeft: '1rem',
  },
  actions: {
    display: 'flex',
    gap: '1rem',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginBottom: '2rem',
  },
  logoutButton: {
    backgroundColor: '#ef4444',
    color: 'white',
    padding: '0.75rem 2rem',
    border: 'none',
    borderRadius: '8px',
    fontSize: '1rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  homeButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '0.75rem 2rem',
    border: 'none',
    borderRadius: '8px',
    fontSize: '1rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  contact: {
    borderTop: '1px solid #e5e7eb',
    paddingTop: '1.5rem',
    color: '#6b7280',
  },
  link: {
    color: '#667eea',
    textDecoration: 'none',
  },
};

export default PendingApproval;