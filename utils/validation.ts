export function validateLoginForm(
  email: string,
  password: string,
): string | null {
  if (!email.trim() || !password.trim()) {
    return "Please fill in all fields.";
  }
  return null;
}

export function validateSignupForm(input: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): string | null {
  const { firstName, lastName, email, password, confirmPassword } = input;

  if (
    !firstName.trim() ||
    !lastName.trim() ||
    !email.trim() ||
    !password ||
    !confirmPassword
  ) {
    return "Please fill in all fields.";
  }

  if (password !== confirmPassword) {
    return "Passwords do not match.";
  }

  if (password.length < 6) {
    return "Password must be at least 6 characters.";
  }

  return null;
}

export function validatePhone(phone: string): boolean {
  const cleaned = phone.replace(/\D/g, "");
  return cleaned.length === 11 && cleaned.startsWith("03");
}

export function validateReportForm(input: {
  requiredFields: string[];
  imageCount: number;
  contactPhone: string;
  date?: string;
}): string | null {
  const { requiredFields, imageCount, contactPhone, date } = input;

  if (requiredFields.some((field) => !field.trim())) {
    return "Please fill in all required fields";
  }

  if (imageCount < 2) {
    return "Please upload at least 2 photos to verify your report";
  }

  if (!validatePhone(contactPhone)) {
    return "Phone number must be in format: 03xx-xxxxxxx";
  }

  if (date && !/^\d{2}-\d{2}-\d{4}$/.test(date)) {
    return "Date must be in DD-MM-YYYY format";
  }

  return null;
}
