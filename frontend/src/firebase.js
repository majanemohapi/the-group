import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBZ9QSBdWTlKVeyhZluem8bjEUa0mPvkzM",
  authDomain: "career-guidance-platform-bdcd3.firebaseapp.com",
  projectId: "career-guidance-platform-bdcd3",
  storageBucket: "career-guidance-platform-bdcd3.firebasestorage.app",
  messagingSenderId: "310732715468",
  appId: "1:310732715468:web:1c7ea608e1971443595969",
  measurementId: "G-MJ2DY8TR4E"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const analytics = getAnalytics(app);

export default app;