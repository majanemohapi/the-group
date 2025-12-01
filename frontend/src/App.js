import React, { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import Home from './pages/Home';
import Admin from './pages/Admin';
import Institute from './pages/Institute';
import Student from './pages/Student';
import Company from './pages/Company';
import Login from './pages/Login';
import Register from './pages/Register';
import PendingApproval from './pages/PendingApproval';
import { NotificationContainer } from './components/ui/Notification';
import Loading from './components/ui/Loading';
import { initializeSampleData } from './utils/initializeData';
import './index.css';
import './components/Navigation.css';

// Protected Route Component
function ProtectedRoute({ children, role }) {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [userStatus, setUserStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // User is signed in
        const userData = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          emailVerified: firebaseUser.emailVerified
        };
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));

        // Get user role and status from Firestore
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const userDataFromFirestore = userDoc.data();
            setUserRole(userDataFromFirestore.role);
            setUserStatus(userDataFromFirestore.status);
            console.log('User role:', userDataFromFirestore.role, 'Status:', userDataFromFirestore.status);
          } else {
            console.log('No user document found in Firestore');
            setUserRole(null);
            setUserStatus(null);
          }
        } catch (error) {
          console.error('Error fetching user data:', error);
          setUserRole(null);
          setUserStatus(null);
        }
      } else {
        // User is signed out
        setUser(null);
        setUserRole(null);
        setUserStatus(null);
        localStorage.removeItem('user');
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        // User not logged in - redirect to register
        navigate('/register', { state: { role, from: location.pathname } });
      } else if (user && role && userRole !== role) {
        // User logged in but wrong role
        console.log(`User role: ${userRole}, Required role: ${role}`);
        alert(`You must be registered as ${role} to access this page.`);
        navigate('/register', { state: { role } });
      } else if (user && role && userRole === role && userStatus === 'pending') {
        // User logged in but pending approval
        console.log(`User status: ${userStatus}`);
        navigate('/pending-approval', { state: { role } });
      } else if (user && role && userRole === role && userStatus === 'rejected') {
        // User logged in but rejected
        alert(`Your ${role} account application was rejected. Please contact support.`);
        navigate('/');
      }
    }
  }, [user, userRole, userStatus, loading, role, navigate, location]);

  if (loading) {
    return <Loading text="Checking authentication..." />;
  }

  if (!user) {
    return null;
  }

  if (role && userRole !== role) {
    return (
      <div style={accessDeniedStyles.container}>
        <div style={accessDeniedStyles.content}>
          <h1 style={accessDeniedStyles.title}>Access Denied</h1>
          <p style={accessDeniedStyles.message}>
            You don't have permission to access this page. 
            You are registered as <strong>{userRole}</strong> but this page requires <strong>{role}</strong> role.
          </p>
          <div style={accessDeniedStyles.actions}>
            <button
              onClick={() => navigate('/')}
              style={accessDeniedStyles.button}
            >
              Go Home
            </button>
            <button
              onClick={() => navigate('/register', { state: { role } })}
              style={accessDeniedStyles.secondaryButton}
            >
              Register as {role}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}

// Top Navigation Component - Simplified
function TopNavigation() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName
        });

        // Get user role from Firestore
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            setUserRole(userDoc.data().role);
          }
        } catch (error) {
          console.error('Error fetching user role:', error);
        }
      } else {
        setUser(null);
        setUserRole(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      localStorage.removeItem('user');
      navigate('/');
      setMobileMenuOpen(false);
    } catch (error) {
      console.error('Error signing out:', error);
      alert('Error signing out. Please try again.');
    }
  };

  if (loading) {
    return (
      <nav className="navbar">
        <div className="loading-container">
          <Loading text="Loading..." />
        </div>
      </nav>
    );
  }

  return (
    <nav className="navbar">
      <div className="navbar-content">
        {/* Logo */}
        <div className="logo-section" onClick={() => navigate('/')}>
          <h2 className="logo">CareerGuide</h2>
          <p className="tagline">Lesotho</p>
        </div>

        {/* Desktop Navigation - Simplified */}
        <div className="desktop-nav">
          <button
            onClick={() => navigate('/')}
            className={`nav-button ${location.pathname === '/' ? 'active-nav-button' : ''}`}
          >
            Home
          </button>
        </div>

        {/* User Section */}
        <div className="user-section">
          {user ? (
            <div className="user-info">
              <span className="user-email">
                {user.email} ({userRole})
              </span>
              {!auth.currentUser?.emailVerified && (
                <span className="verification-warning" title="Verify your email">
                  ⚠️
                </span>
              )}
              <button
                onClick={handleLogout}
                className="logout-button"
              >
                Logout
              </button>
            </div>
          ) : (
            <div className="auth-buttons">
              <button
                onClick={() => navigate('/login')}
                className="login-button"
              >
                Login
              </button>
              <button
                onClick={() => navigate('/register')}
                className="register-button"
              >
                Register
              </button>
            </div>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          className="mobile-menu-button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          ☰
        </button>
      </div>

      {/* Mobile Menu - Simplified */}
      {mobileMenuOpen && (
        <div className="mobile-menu">
          <button
            onClick={() => {
              navigate('/');
              setMobileMenuOpen(false);
            }}
            className={`mobile-nav-button ${location.pathname === '/' ? 'active-nav-button' : ''}`}
          >
            Home
          </button>
          
          {!user && (
            <>
              <button
                onClick={() => {
                  navigate('/login');
                  setMobileMenuOpen(false);
                }}
                className="mobile-nav-button"
              >
                Login
              </button>
              <button
                onClick={() => {
                  navigate('/register');
                  setMobileMenuOpen(false);
                }}
                className="mobile-nav-button"
              >
                Register
              </button>
            </>
          )}
          
          {user && (
            <div className="mobile-user-info">
              <p className="mobile-user-email">{user.email}</p>
              <p className="mobile-user-role">Role: {userRole}</p>
              <button
                onClick={handleLogout}
                className="mobile-logout-button"
              >
                Logout
              </button>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}

// Main App Component
function App() {
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Initialize sample data
        await initializeSampleData();
      } catch (error) {
        console.error('Error initializing app:', error);
      } finally {
        setInitializing(false);
      }
    };

    initializeApp();
  }, []);

  if (initializing) {
    return (
      <div style={appStyles.loadingContainer}>
        <Loading text="Initializing CareerGuide..." />
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div style={appStyles.appContainer}>
        <TopNavigation />
        <div style={appStyles.mainContent}>
          <NotificationContainer />
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login />} />
            <Route path="/pending-approval" element={<PendingApproval />} />
            
            {/* Protected Routes */}
            <Route
              path="/student"
              element={
                <ProtectedRoute role="student">
                  <Student />
                </ProtectedRoute>
              }
            />
            <Route
              path="/institute"
              element={
                <ProtectedRoute role="institute">
                  <Institute />
                </ProtectedRoute>
              }
            />
            <Route
              path="/company"
              element={
                <ProtectedRoute role="company">
                  <Company />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute role="admin">
                  <Admin />
                </ProtectedRoute>
              }
            />
            
            {/* Fallback route */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}

// 404 Not Found Component
function NotFound() {
  const navigate = useNavigate();
  
  return (
    <div style={notFoundStyles.container}>
      <div style={notFoundStyles.content}>
        <h1 style={notFoundStyles.title}>404</h1>
        <h2 style={notFoundStyles.subtitle}>Page Not Found</h2>
        <p style={notFoundStyles.message}>
          The page you're looking for doesn't exist or you don't have permission to access it.
        </p>
        <div style={notFoundStyles.actions}>
          <button
            onClick={() => navigate('/')}
            style={notFoundStyles.button}
          >
            Go Home
          </button>
          <button
            onClick={() => navigate(-1)}
            style={notFoundStyles.secondaryButton}
          >
            Go Back
          </button>
        </div>
      </div>
    </div>
  );
}

// Access Denied Styles
const accessDeniedStyles = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '50vh',
    padding: '2rem',
  },
  content: {
    textAlign: 'center',
    backgroundColor: 'white',
    padding: '3rem',
    borderRadius: '12px',
    boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1)',
    maxWidth: '500px',
    width: '100%',
  },
  title: {
    fontSize: '2rem',
    fontWeight: 'bold',
    color: '#ef4444',
    margin: '0 0 1rem 0',
  },
  message: {
    color: '#6b7280',
    fontSize: '1.125rem',
    lineHeight: '1.6',
    marginBottom: '2rem',
  },
  actions: {
    display: 'flex',
    gap: '1rem',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  button: {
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
  secondaryButton: {
    backgroundColor: 'transparent',
    color: '#667eea',
    padding: '0.75rem 2rem',
    border: '2px solid #667eea',
    borderRadius: '8px',
    fontSize: '1rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
};

const appStyles = {
  appContainer: {
    minHeight: '100vh',
    backgroundColor: '#f8fafc',
  },
  mainContent: {
    paddingTop: '80px', // Account for fixed navbar height
    minHeight: 'calc(100vh - 80px)',
    position: 'relative',
  },
  loadingContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '100vh',
    backgroundColor: '#f8fafc',
  },
};

const notFoundStyles = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    backgroundColor: '#f8fafc',
    padding: '2rem',
  },
  content: {
    textAlign: 'center',
    backgroundColor: 'white',
    padding: '3rem',
    borderRadius: '12px',
    boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1)',
    maxWidth: '500px',
    width: '100%',
  },
  title: {
    fontSize: '6rem',
    fontWeight: 'bold',
    color: '#667eea',
    margin: '0 0 1rem 0',
    lineHeight: 1,
  },
  subtitle: {
    fontSize: '2rem',
    fontWeight: 'bold',
    color: '#1f2937',
    margin: '0 0 1rem 0',
  },
  message: {
    color: '#6b7280',
    fontSize: '1.125rem',
    lineHeight: '1.6',
    marginBottom: '2rem',
  },
  actions: {
    display: 'flex',
    gap: '1rem',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  button: {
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
  secondaryButton: {
    backgroundColor: 'transparent',
    color: '#667eea',
    padding: '0.75rem 2rem',
    border: '2px solid #667eea',
    borderRadius: '8px',
    fontSize: '1rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
};

export default App;