export const sessionCookieName = "mj_computers_session";

const sameSiteValues = new Set(["lax", "strict", "none"]);
const configuredSameSite = (
  process.env.SESSION_COOKIE_SAME_SITE || "lax"
).toLowerCase();

if (!sameSiteValues.has(configuredSameSite)) {
  throw new Error(
    "SESSION_COOKIE_SAME_SITE must be lax, strict, or none.",
  );
}

export const sessionCookieSameSite =
  configuredSameSite[0].toUpperCase() + configuredSameSite.slice(1);
export const sessionCookieSecure =
  process.env.NODE_ENV === "production" || configuredSameSite === "none";

export function setSessionCookie(res, token) {
  const attributes = [
    `${sessionCookieName}=${token}`,
    "Path=/api",
    "HttpOnly",
    `SameSite=${sessionCookieSameSite}`,
    "Max-Age=7200",
  ];
  if (sessionCookieSecure) attributes.push("Secure");
  res.append("Set-Cookie", attributes.join("; "));
}

export function clearSessionCookie(res) {
  const attributes = [
    `${sessionCookieName}=`,
    "Path=/api",
    "HttpOnly",
    `SameSite=${sessionCookieSameSite}`,
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  ];
  if (sessionCookieSecure) attributes.push("Secure");
  res.append("Set-Cookie", attributes.join("; "));
}

export function readSessionCookie(req) {
  const cookieHeader = req.get("cookie") || "";
  const sessionCookie = cookieHeader
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${sessionCookieName}=`));
  return sessionCookie ? sessionCookie.slice(sessionCookieName.length + 1) : "";
}
