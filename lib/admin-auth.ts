import { cookies } from "next/headers";
import { verifyEmailToken } from "./email-auth";

function configuredAdminEmails() {
  const value = process.env.OPERATIONS_ADMIN_EMAIL
    || process.env.ORDER_ALERT_RECIPIENT
    || process.env.PAYMENT_ALERT_RECIPIENT
    || "";
  return value.split(/[;,]/).map((email) => email.trim().toLowerCase()).filter(Boolean);
}

export function isOperationsAdminEmail(email: string) {
  return configuredAdminEmails().includes(email.trim().toLowerCase());
}

export async function getOperationsSession() {
  const token = (await cookies()).get("web_session")?.value || "";
  const payload = token ? await verifyEmailToken(token, "session") : null;
  return {
    authenticated: Boolean(payload),
    authorized: Boolean(payload && isOperationsAdminEmail(payload.email)),
    email: payload?.email || null,
  };
}
