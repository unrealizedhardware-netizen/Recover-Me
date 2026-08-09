import {
    validateLoginForm,
    validatePhone,
    validateReportForm,
    validateSignupForm,
} from "../utils/validation";

describe("login validation", () => {
  it("rejects missing login fields", () => {
    expect(validateLoginForm("", "")).toBe("Please fill in all fields.");
  });

  it("accepts valid login fields", () => {
    expect(validateLoginForm("user@example.com", "secret123")).toBeNull();
  });
});

describe("signup validation", () => {
  it("rejects mismatched passwords", () => {
    expect(
      validateSignupForm({
        firstName: "A",
        lastName: "B",
        email: "a@b.com",
        password: "123456",
        confirmPassword: "abcdef",
      }),
    ).toBe("Passwords do not match.");
  });

  it("rejects short password", () => {
    expect(
      validateSignupForm({
        firstName: "A",
        lastName: "B",
        email: "a@b.com",
        password: "123",
        confirmPassword: "123",
      }),
    ).toBe("Password must be at least 6 characters.");
  });

  it("accepts valid signup fields", () => {
    expect(
      validateSignupForm({
        firstName: "A",
        lastName: "B",
        email: "a@b.com",
        password: "123456",
        confirmPassword: "123456",
      }),
    ).toBeNull();
  });
});

describe("lost/found report validation", () => {
  it("rejects insufficient images", () => {
    expect(
      validateReportForm({
        requiredFields: ["wallet", "black", "mall"],
        imageCount: 1,
        contactPhone: "0311-1234567",
      }),
    ).toBe("Please upload at least 2 photos to verify your report");
  });

  it("rejects bad phone", () => {
    expect(validatePhone("123")).toBe(false);

    expect(
      validateReportForm({
        requiredFields: ["wallet", "black", "mall"],
        imageCount: 2,
        contactPhone: "123",
      }),
    ).toBe("Phone number must be in format: 03xx-xxxxxxx");
  });

  it("rejects malformed date", () => {
    expect(
      validateReportForm({
        requiredFields: ["wallet", "black", "mall"],
        imageCount: 2,
        contactPhone: "0311-1234567",
        date: "2026-01-01",
      }),
    ).toBe("Date must be in DD-MM-YYYY format");
  });

  it("accepts valid report", () => {
    expect(
      validateReportForm({
        requiredFields: ["wallet", "black", "mall"],
        imageCount: 2,
        contactPhone: "0311-1234567",
        date: "01-01-2026",
      }),
    ).toBeNull();
  });
});
