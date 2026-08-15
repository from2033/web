export function allowedOrigins(value = "") {
  return new Set(value.split(",").map((item) => item.trim()).filter(Boolean));
}

export function originAllowed(origin, configured) {
  return Boolean(origin && configured.has(origin));
}

export function clientIp(headers = {}) {
  const forwarded = String(headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || String(headers["x-real-ip"] || "").trim() || "unknown";
}
