// Simple notification system using localStorage
// In production, you'd use Firebase Cloud Messaging or a proper notification service

export const notificationService = {
  // Store notification in localStorage (simplified)
  addNotification: (userId, notification) => {
    const key = `notifications_${userId}`;
    const existing = JSON.parse(localStorage.getItem(key) || '[]');
    const newNotification = {
      id: Date.now().toString(),
      ...notification,
      timestamp: new Date().toISOString(),
      read: false
    };
    const updated = [newNotification, ...existing];
    localStorage.setItem(key, JSON.stringify(updated));
    return newNotification;
  },

  // Get user notifications
  getNotifications: (userId) => {
    const key = `notifications_${userId}`;
    return JSON.parse(localStorage.getItem(key) || '[]');
  },

  // Mark notification as read
  markAsRead: (userId, notificationId) => {
    const key = `notifications_${userId}`;
    const notifications = JSON.parse(localStorage.getItem(key) || '[]');
    const updated = notifications.map(notif => 
      notif.id === notificationId ? { ...notif, read: true } : notif
    );
    localStorage.setItem(key, JSON.stringify(updated));
  },

  // Clear all notifications
  clearAll: (userId) => {
    const key = `notifications_${userId}`;
    localStorage.setItem(key, '[]');
  }
};

// Email notification simulation
export const emailService = {
  sendVerificationEmail: async (email) => {
    // In production, integrate with email service like SendGrid, Mailgun, etc.
    console.log(`Verification email sent to: ${email}`);
    return { success: true };
  },

  sendAdmissionNotification: async (email, institution, course, status) => {
    console.log(`Admission ${status} notification sent to ${email} for ${course} at ${institution}`);
    return { success: true };
  },

  sendJobNotification: async (email, jobTitle, company) => {
    console.log(`Job notification sent to ${email} for ${jobTitle} at ${company}`);
    return { success: true };
  }
};