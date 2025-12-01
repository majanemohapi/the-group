import React from 'react';
import { collection, addDoc, getDocs } from 'firebase/firestore';
import { db } from '../firebase';

const TestFirebase = () => {
  const testFirestore = async () => {
    try {
      // Test write
      const docRef = await addDoc(collection(db, 'test'), {
        message: 'Hello Firestore!',
        timestamp: new Date().toISOString()
      });
      console.log('Document written with ID: ', docRef.id);

      // Test read
      const querySnapshot = await getDocs(collection(db, 'test'));
      querySnapshot.forEach((doc) => {
        console.log(`${doc.id} => ${JSON.stringify(doc.data())}`);
      });

      alert('Firestore test successful! Check console for details.');
    } catch (error) {
      console.error('Firestore test failed:', error);
      alert('Firestore test failed. Check console for error.');
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <h2>Firebase Firestore Test</h2>
      <button onClick={testFirestore} style={styles.button}>
        Test Firestore Connection
      </button>
    </div>
  );
};

const styles = {
  button: {
    backgroundColor: '#667eea',
    color: 'white',
    padding: '10px 20px',
    border: 'none',
    borderRadius: '5px',
    cursor: 'pointer'
  }
};

export default TestFirebase;