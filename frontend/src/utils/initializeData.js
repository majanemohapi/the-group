import { collection, doc, setDoc, getDocs } from 'firebase/firestore';
import { db } from '../firebase';  // Fixed import path

export const initializeSampleData = async () => {
  try {
    console.log('🔄 Checking if sample data already exists...');

    // Check if data already exists
    const institutionsSnapshot = await getDocs(collection(db, 'institutions'));
    if (institutionsSnapshot.size > 0) {
      console.log('✅ Sample data already exists, skipping initialization');
      return;
    }

    console.log('📊 Creating sample data...');

    // Create sample institutions with proper document IDs
    const institutions = [
      {
        id: 'institution-1',
        name: 'National University of Lesotho',
        location: 'Roma, Maseru',
        email: 'admissions@nul.ls',
        phone: '+266 22340601',
        description: 'Premier institution of higher learning in Lesotho',
        status: 'active',
        createdAt: new Date()
      },
      {
        id: 'institution-2',
        name: 'Lerotholi Polytechnic',
        location: 'Maseru, Lesotho', 
        email: 'info@lerotholi.org',
        phone: '+266 22315236',
        description: 'Technical and vocational education institution',
        status: 'active',
        createdAt: new Date()
      }
    ];

    // Create institutions with specific document IDs
    for (const institution of institutions) {
      await setDoc(doc(db, 'institutions', institution.id), institution);
      console.log(`✅ Created institution: ${institution.name}`);
    }

    // Create sample courses with proper document references
    const courses = [
      {
        id: 'course-1',
        name: 'Computer Science',
        description: 'Bachelor of Science in Computer Science',
        duration: '4 years',
        minimumGrade: 3.0,
        fees: 15000,
        institutionId: 'institution-1',
        institutionName: 'National University of Lesotho',
        status: 'active',
        availableSpots: 50,
        applicationDeadline: new Date('2024-12-31'),
        createdAt: new Date()
      },
      {
        id: 'course-2',
        name: 'Business Administration', 
        description: 'Bachelor of Business Administration',
        duration: '3 years',
        minimumGrade: 2.8,
        fees: 12000,
        institutionId: 'institution-1',
        institutionName: 'National University of Lesotho',
        status: 'active', 
        availableSpots: 80,
        applicationDeadline: new Date('2024-12-31'),
        createdAt: new Date()
      },
      {
        id: 'course-3',
        name: 'Electrical Engineering',
        description: 'Diploma in Electrical Engineering',
        duration: '3 years',
        minimumGrade: 2.5,
        fees: 10000,
        institutionId: 'institution-2',
        institutionName: 'Lerotholi Polytechnic',
        status: 'active',
        availableSpots: 40,
        applicationDeadline: new Date('2024-12-31'),
        createdAt: new Date()
      }
    ];

    for (const course of courses) {
      await setDoc(doc(db, 'courses', course.id), course);
      console.log(`✅ Created course: ${course.name}`);
    }

    // Create sample jobs
    const jobs = [
      {
        id: 'job-1',
        title: 'Software Developer',
        company: 'Tech Solutions Lesotho',
        location: 'Maseru, Lesotho',
        type: 'Full-time',
        salary: 'M15,000 - M20,000',
        description: 'We are looking for a skilled software developer to join our growing team. The ideal candidate should have experience with modern web technologies.',
        requirements: [
          'Degree in Computer Science or related field',
          '2+ years of experience with JavaScript/TypeScript',
          'Experience with React or similar frameworks',
          'Knowledge of database systems'
        ],
        responsibilities: [
          'Develop and maintain web applications',
          'Collaborate with cross-functional teams',
          'Write clean, maintainable code',
          'Participate in code reviews'
        ],
        applicationDeadline: new Date('2024-12-31'),
        postedAt: new Date(),
        status: 'active'
      },
      {
        id: 'job-2',
        title: 'Marketing Intern',
        company: 'Business Growth Lesotho',
        location: 'Maseru, Lesotho',
        type: 'Internship',
        salary: 'M5,000 - M7,000',
        description: 'Great opportunity for marketing students or recent graduates to gain practical experience in a dynamic business environment.',
        requirements: [
          'Currently enrolled in Marketing or Business program',
          'Good communication skills',
          'Basic knowledge of digital marketing',
          'Willingness to learn'
        ],
        responsibilities: [
          'Assist with social media management',
          'Support marketing campaign execution',
          'Conduct market research',
          'Help with content creation'
        ],
        applicationDeadline: new Date('2024-11-30'),
        postedAt: new Date(),
        status: 'active'
      }
    ];

    for (const job of jobs) {
      await setDoc(doc(db, 'jobs', job.id), job);
      console.log(`✅ Created job: ${job.title}`);
    }

    console.log('🎉 Sample data initialized successfully!');
    console.log(`📊 Created: ${institutions.length} institutions, ${courses.length} courses, ${jobs.length} jobs`);

  } catch (error) {
    console.error('❌ Error initializing sample data:', error);
    
    // More detailed error information
    if (error.code === 'permission-denied') {
      console.error('🔐 Firestore Permission Denied!');
      console.error('💡 Please update your Firestore security rules:');
      console.error('   1. Go to Firebase Console → Firestore Database → Rules');
      console.error('   2. Replace with: rules_version = \"2\"; service cloud.firestore { match /databases/{database}/documents { match /{document=**} { allow read, write: if true; } } }');
      console.error('   3. Click \"Publish\"');
    } else if (error.code === 'unavailable') {
      console.error('🌐 Network error - Please check your internet connection');
    } else {
      console.error('🔧 Error details:', error.message);
    }
  }
};

// Optional: Function to check if data exists
export const checkSampleData = async () => {
  try {
    const institutions = await getDocs(collection(db, 'institutions'));
    const courses = await getDocs(collection(db, 'courses'));
    const jobs = await getDocs(collection(db, 'jobs'));
    
    console.log(`📊 Current data: ${institutions.size} institutions, ${courses.size} courses, ${jobs.size} jobs`);
    return {
      institutions: institutions.size,
      courses: courses.size,
      jobs: jobs.size
    };
  } catch (error) {
    console.error('Error checking sample data:', error);
    return null;
  }
};