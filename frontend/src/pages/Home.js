import React from 'react';
import { useNavigate } from 'react-router-dom';

const Home = () => {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const features = [
    {
      title: 'For Students',
      description: 'Discover institutions, apply for courses, and find career opportunities.',
      role: 'student',
      features: ['Course Applications', 'Admission Tracking', 'Job Matching', 'Transcript Upload']
    },
    {
      title: 'For Institutions',
      description: 'Manage courses, review applications, and publish admissions.',
      role: 'institute',
      features: ['Course Management', 'Application Review', 'Admission Publishing', 'Student Management']
    },
    {
      title: 'For Companies',
      description: 'Post jobs, find qualified candidates, and manage applications.',
      role: 'company',
      features: ['Job Posting', 'Candidate Matching', 'Application Management', 'Profile Management']
    },
    {
      title: 'For Administrators',
      description: 'Manage system users, institutions, and generate reports.',
      role: 'admin',
      features: ['User Management', 'Institution Approval', 'System Reports', 'Platform Monitoring']
    }
  ];

  const handleGetStarted = (role) => {
    if (user.uid) {
      navigate(`/${role}`);
    } else {
      navigate('/register', { state: { role } });
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.hero}>
        <h1 style={styles.heroTitle}>
          Career Guidance & Employment Platform
        </h1>
        <p style={styles.heroSubtitle}>
          Connecting Lesotho's students with educational institutions and career opportunities
        </p>
        
        {!user.uid && (
          <div style={styles.heroButtons}>
            <button 
              style={styles.primaryButton}
              onClick={() => navigate('/register')}
            >
              Get Started
            </button>
            <button 
              style={styles.secondaryButton}
              onClick={() => navigate('/login')}
            >
              Login
            </button>
          </div>
        )}
      </div>

      <div style={styles.features}>
        <h2 style={styles.sectionTitle}>Platform Features</h2>
        <div style={styles.featuresGrid}>
          {features.map((feature, index) => (
            <div key={index} style={styles.featureCard}>
              <h3 style={styles.featureTitle}>{feature.title}</h3>
              <p style={styles.featureDescription}>{feature.description}</p>
              
              <ul style={styles.featureList}>
                {feature.features.map((item, idx) => (
                  <li key={idx} style={styles.featureItem}>{item}</li>
                ))}
              </ul>
              
              <button
                style={styles.featureButton}
                onClick={() => handleGetStarted(feature.role)}
              >
                Get Started as {feature.title.split(' ')[1]}
              </button>
            </div>
          ))}
        </div>
      </div>

      {user.uid && (
        <div style={styles.userWelcome}>
          <div style={styles.welcomeCard}>
            <h2>Welcome back, {user.email}!</h2>
            <p>Continue to your dashboard to manage your activities.</p>
            <button
              style={styles.primaryButton}
              onClick={() => {
                const role = user.email.includes('admin') ? 'admin' :
                           user.email.includes('institute') ? 'institute' :
                           user.email.includes('company') ? 'company' : 'student';
                navigate(`/${role}`);
              }}
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      )}

      <footer style={styles.footer}>
        <p>CareerGuide Lesotho - Empowering Education and Employment</p>
      </footer>
    </div>
  );
};

const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#f8fafc',
  },
  hero: {
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    padding: '4rem 2rem',
    textAlign: 'center',
  },
  heroTitle: {
    fontSize: '3rem',
    fontWeight: 'bold',
    marginBottom: '1rem',
  },
  heroSubtitle: {
    fontSize: '1.25rem',
    marginBottom: '2rem',
    opacity: 0.9,
  },
  heroButtons: {
    display: 'flex',
    gap: '1rem',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  primaryButton: {
    backgroundColor: 'white',
    color: '#667eea',
    padding: '0.75rem 2rem',
    border: 'none',
    borderRadius: '8px',
    fontSize: '1rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    color: 'white',
    padding: '0.75rem 2rem',
    border: '2px solid white',
    borderRadius: '8px',
    fontSize: '1rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  features: {
    padding: '4rem 2rem',
    maxWidth: '1200px',
    margin: '0 auto',
  },
  sectionTitle: {
    fontSize: '2.5rem',
    textAlign: 'center',
    marginBottom: '3rem',
    color: '#1f2937',
  },
  featuresGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '2rem',
  },
  featureCard: {
    backgroundColor: 'white',
    padding: '2rem',
    borderRadius: '12px',
    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
    border: '1px solid #e5e7eb',
    textAlign: 'center',
  },
  featureTitle: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    marginBottom: '1rem',
    color: '#1f2937',
  },
  featureDescription: {
    color: '#6b7280',
    marginBottom: '1.5rem',
    lineHeight: '1.6',
  },
  featureList: {
    textAlign: 'left',
    marginBottom: '2rem',
    paddingLeft: '1rem',
  },
  featureItem: {
    marginBottom: '0.5rem',
    color: '#4b5563',
  },
  featureButton: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '0.75rem 1.5rem',
    border: 'none',
    borderRadius: '6px',
    fontSize: '0.875rem',
    fontWeight: '500',
    cursor: 'pointer',
    width: '100%',
    transition: 'all 0.2s',
  },
  userWelcome: {
    padding: '2rem',
    display: 'flex',
    justifyContent: 'center',
  },
  welcomeCard: {
    backgroundColor: 'white',
    padding: '2rem',
    borderRadius: '12px',
    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
    border: '1px solid #e5e7eb',
    textAlign: 'center',
    maxWidth: '500px',
    width: '100%',
  },
  footer: {
    backgroundColor: '#1f2937',
    color: 'white',
    textAlign: 'center',
    padding: '2rem',
    marginTop: '4rem',
  },
};

export default Home;