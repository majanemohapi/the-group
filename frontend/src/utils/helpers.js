// Format date to readable string
export const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

// Format date with time
export const formatDateTime = (dateString) => {
  if (!dateString) return 'N/A';
  
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

// Get user role from email (simplified - in real app, get from user data)
export const getUserRole = (email) => {
  if (!email) return null;
  
  if (email.includes('admin')) return 'admin';
  if (email.includes('institute')) return 'institute';
  if (email.includes('company')) return 'company';
  if (email.includes('student')) return 'student';
  
  return 'student'; // default
};

// Calculate application status color
export const getStatusColor = (status) => {
  switch (status) {
    case 'admitted':
      return '#10b981'; // green
    case 'rejected':
      return '#ef4444'; // red
    case 'pending':
      return '#f59e0b'; // amber
    case 'waiting_list':
      return '#8b5cf6'; // violet
    default:
      return '#6b7280'; // gray
  }
};

// Format currency
export const formatCurrency = (amount) => {
  if (!amount) return 'Free';
  return new Intl.NumberFormat('en-LS', {
    style: 'currency',
    currency: 'LSL'
  }).format(amount);
};

// Truncate long text
export const truncateText = (text, maxLength = 100) => {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

// Generate random ID (for client-side temporary IDs)
export const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

// Get initial from name
export const getInitials = (name) => {
  if (!name) return 'U';
  return name
    .split(' ')
    .map(part => part[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);
};