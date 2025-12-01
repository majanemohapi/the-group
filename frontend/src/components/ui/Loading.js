import React from 'react';

const Loading = ({ size = 'medium', text = 'Loading...' }) => {
  const sizes = {
    small: '1rem',
    medium: '2rem',
    large: '3rem'
  };

  return (
    <div style={styles.container}>
      <div
        style={{
          ...styles.spinner,
          width: sizes[size],
          height: sizes[size],
          borderWidth: size === 'small' ? '2px' : '4px'
        }}
      ></div>
      {text && <p style={styles.text}>{text}</p>}
    </div>
  );
};

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2rem',
  },
  spinner: {
    border: '4px solid #f3f4f6',
    borderTop: '4px solid #667eea',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  text: {
    marginTop: '1rem',
    color: '#6b7280',
    fontSize: '0.875rem',
  },
};

// Add CSS animation
const styleSheet = document.styleSheets[0];
const keyframes = `
@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
`;

try {
  styleSheet.insertRule(keyframes, styleSheet.cssRules.length);
} catch (err) {
  // Fallback if CSS injection fails
  const style = document.createElement('style');
  style.textContent = keyframes;
  document.head.appendChild(style);
}

export default Loading;