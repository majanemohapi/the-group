import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const navItems = [
    { path: '/', label: 'Home', protected: false },
    { path: '/student', label: 'Student', protected: true, role: 'student' },
    { path: '/institute', label: 'Institute', protected: true, role: 'institute' },
    { path: '/company', label: 'Company', protected: true, role: 'company' },
    { path: '/admin', label: 'Admin', protected: true, role: 'admin' },
  ];

  const handleNavClick = (item) => {
    if (item.protected) {
      const email = user.email || '';
      if (!user.uid) {
        navigate('/register', { state: { role: item.role } });
      } else if (!email.includes(item.role)) {
        alert(`You must register as ${item.role} first.`);
        navigate('/register', { state: { role: item.role } });
      } else {
        navigate(item.path);
      }
    } else {
      navigate(item.path);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    navigate('/');
    window.location.reload();
  };

  return (
    <nav style={navbarStyles.navbar}>
      {/* Logo Section */}
      <div style={navbarStyles.logoSection}>
        <h2 style={navbarStyles.logo}>CareerGuide</h2>
        <p style={navbarStyles.tagline}>Lesotho</p>
      </div>

      {/* Navigation Links */}
      <div style={navbarStyles.navLinks}>
        {navItems.map((item) => (
          <button
            key={item.path}
            onClick={() => handleNavClick(item)}
            style={{
              ...navbarStyles.navButton,
              ...(location.pathname === item.path ? navbarStyles.activeNavButton : {}),
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* User Section */}
      <div style={navbarStyles.userSection}>
        {user.uid ? (
          <>
            <span style={navbarStyles.userInfo}>
              Logged in as: <strong>{user.email}</strong>
            </span>
            <button
              onClick={handleLogout}
              style={navbarStyles.logoutButton}
            >
              Logout
            </button>
          </>
        ) : (
          <div style={navbarStyles.authButtons}>
            <button
              onClick={() => navigate('/login')}
              style={navbarStyles.loginButton}
            >
              Login
            </button>
            <button
              onClick={() => navigate('/register')}
              style={navbarStyles.registerButton}
            >
              Register
            </button>
          </div>
        )}
      </div>
    </nav>
  );
};

const navbarStyles = {
  navbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1f2937',
    color: 'white',
    padding: '0 2rem',
    height: '70px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
    position: 'sticky',
    top: 0,
    zIndex: 1000,
  },
  logoSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  logo: {
    margin: 0,
    fontSize: '1.5rem',
    fontWeight: 'bold',
    background: 'linear-gradient(45deg, #667eea, #764ba2)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  tagline: {
    margin: 0,
    fontSize: '0.8rem',
    color: '#9ca3af',
  },
  navLinks: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
  },
  navButton: {
    background: 'transparent',
    border: 'none',
    color: '#d1d5db',
    padding: '0.75rem 1.5rem',
    borderRadius: '6px',
    fontSize: '0.9rem',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'all 0.2s',
    textDecoration: 'none',
  },
  activeNavButton: {
    backgroundColor: '#374151',
    color: '#ffffff',
    borderBottom: '2px solid #667eea',
  },
  userSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  userInfo: {
    fontSize: '0.8rem',
    color: '#9ca3af',
  },
  logoutButton: {
    background: 'transparent',
    border: '1px solid #ef4444',
    color: '#ef4444',
    padding: '0.5rem 1rem',
    borderRadius: '4px',
    fontSize: '0.8rem',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  authButtons: {
    display: 'flex',
    gap: '0.5rem',
  },
  loginButton: {
    background: 'transparent',
    border: '1px solid #667eea',
    color: '#667eea',
    padding: '0.5rem 1rem',
    borderRadius: '4px',
    fontSize: '0.8rem',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  registerButton: {
    background: '#667eea',
    border: '1px solid #667eea',
    color: 'white',
    padding: '0.5rem 1rem',
    borderRadius: '4px',
    fontSize: '0.8rem',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
};

// Add hover effects using CSS
const style = document.createElement('style');
style.textContent = `
  .nav-button:hover {
    background-color: #374151 !important;
    color: #ffffff !important;
  }
  .logout-button:hover {
    background-color: #ef4444 !important;
    color: white !important;
  }
  .login-button:hover {
    background-color: #667eea !important;
    color: white !important;
  }
  .register-button:hover {
    background-color: #5a6fd8 !important;
  }
`;
document.head.appendChild(style);

export default Navbar;