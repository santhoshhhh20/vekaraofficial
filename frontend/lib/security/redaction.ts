const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const embeddedEmailPattern = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const phonePattern = /^\+?[\d\s().-]{7,20}$/;
const embeddedPhonePattern = /\+?[1-9]\d{9,14}\b/g;

export function redactPersonalData(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactPersonalData);
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => {
      const normalized = key.toLowerCase();
      if (/card|cvv|otp|pan|token|password|secret/.test(normalized)) return [key, "[REDACTED]"];
      if (/customer_details|billing_details|shipping_details/.test(normalized)) return [key, "[REDACTED]"];
      if ((normalized.includes("email") || normalized.includes("phone")) && typeof entry === "string") return [key, maskPersonalValue(entry)];
      return [key, redactPersonalData(entry)];
    }));
  }
  if (typeof value === "string") {
    if (emailPattern.test(value) || phonePattern.test(value)) return maskPersonalValue(value);
    return value.replace(embeddedEmailPattern, maskPersonalValue).replace(embeddedPhonePattern, maskPersonalValue);
  }
  return value;
}

export function maskPersonalValue(value: string) {
  if (emailPattern.test(value)) {
    const [name, domain] = value.split("@");
    return `${name.slice(0, 1)}***@${domain}`;
  }
  const digits = value.replace(/\D/g, "");
  return `${value.startsWith("+") ? "+" : ""}${"*".repeat(Math.max(4, digits.length - 2))}${digits.slice(-2)}`;
}
