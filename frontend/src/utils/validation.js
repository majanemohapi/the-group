export const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePassword = (password) => {
  return password.length >= 6;
};

export const validatePhone = (phone) => {
  const phoneRegex = /^[+]?[\d\s-()]{10,}$/;
  return phoneRegex.test(phone);
};

export const validateGPA = (gpa) => {
  const num = parseFloat(gpa);
  return !isNaN(num) && num >= 0 && num <= 4.0;
};

export const validateRequired = (value) => {
  return value && value.trim().length > 0;
};

export const validateMinValue = (value, min) => {
  const num = parseFloat(value);
  return !isNaN(num) && num >= min;
};

export const validateForm = (fields) => {
  const errors = {};
  
  Object.keys(fields).forEach(field => {
    const value = fields[field];
    
    switch (field) {
      case 'email':
        if (!validateEmail(value)) {
          errors[field] = 'Please enter a valid email address';
        }
        break;
      case 'password':
        if (!validatePassword(value)) {
          errors[field] = 'Password must be at least 6 characters long';
        }
        break;
      case 'phone':
        if (!validatePhone(value)) {
          errors[field] = 'Please enter a valid phone number';
        }
        break;
      case 'gpa':
        if (!validateGPA(value)) {
          errors[field] = 'GPA must be between 0.0 and 4.0';
        }
        break;
      case 'name':
      case 'institutionName':
      case 'companyName':
        if (!validateRequired(value)) {
          errors[field] = 'This field is required';
        }
        break;
      case 'minimumGrade':
        if (!validateMinValue(value, 0)) {
          errors[field] = 'Minimum grade must be a positive number';
        }
        break;
      default:
        if (field.endsWith('Name') || field.endsWith('Title')) {
          if (!validateRequired(value)) {
            errors[field] = 'This field is required';
          }
        }
    }
  });
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};