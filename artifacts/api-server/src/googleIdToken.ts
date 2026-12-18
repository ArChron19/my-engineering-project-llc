// Verifies a Google ID token and returns its verified email.
// Set GOOGLE_OAUTH_CLIENT_IDS to a comma-separated list: the add-on's Cloud
// project OAuth client ID and the website's Google Sign-In client ID.
import { google } from "googleapis";
import type { Request } from "express";

const client = new google.auth.OAuth2();
const audiences = (process.env.GOOGLE_OAUTH_CLIENT_IDS ?? "")
  .split(",").map((s) => s.trim()).filter(Boolean);

export async function verifiedEmailFrom(req: Request): Promise<string | null> {
  const header = req.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || audiences.length === 0) return null;
  try {
    const ticket = await client.verifyIdToken({ idToken: token, audience: audiences });
    const payload = ticket.getPayload();
    if (!payload?.email || payload.email_verified !== true) return null;
    return payload.email.toLowerCase();
  } catch {
    return null;
  }
}
