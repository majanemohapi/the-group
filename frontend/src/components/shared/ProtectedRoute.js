import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { auth, db } from '../../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Loading from '../ui/Loading';

const ProtectedRoute = ({ children, role }) => {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [userStatus, setUserStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        
        // Get user role and status from Firestore
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            setUserRole(userData.role);
            setUserStatus(userData.status);
          } else {
            setUserRole(null);
            setUserStatus(null);
          }
        } catch (error) {
          console.error('Error fetching user data:', error);
          setUserRole(null);
          setUserStatus(null);
        }
      } else {
        setUser(null);
        setUserRole(null);
        setUserStatus(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        // User not logged in
        navigate('/register', { state: { role, from: location.pathname } });
      } else if (role && userRole !== role) {
        // Wrong role
        alert(`You must be registered as ${role} to access this page.`);
        navigate('/register', { state: { role } });
      } else if (role && userRole === role && userStatus === 'pending') {
        // Pending approval
        navigate('/pending-approval', { state: { role } });
      } else if (role && userRole === role && userStatus === 'rejected') {
        // Rejected
        alert(`Your ${role} account application was rejected. Please contact support.`);
        navigate('/');
      }
    }
  }, [user, userRole, userStatus, loading, role, navigate, location]);

  if (loading) {
    return <Loading text="Checking authentication..." />;
  }

  if (!user || (role && userRole !== role)) {
    return null;
  }

  return children;
};

export default ProtectedRoute;