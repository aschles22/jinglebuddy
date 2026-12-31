import "server-only";

export type SecurityEmail = {
  to: string;
  subject: string;
  text: string;
};

function isLocalSupabase(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return url.startsWith("http://127.0.0.1:") || url.startsWith("http://localhost:");
}

/**
 * Local DEV delivery uses Mailpit. Real SMTP remains gated on Issue #80.
 * Failures never include tokens, PINs, or device credentials.
 */
export async function sendSecurityEmail(message: SecurityEmail): Promise<boolean> {
  if (!message.to || !message.subject || !message.text) return false;
  if (process.env.NODE_ENV === "production") return false;

  const mailpit = process.env.JINGLEBUDDY_MAILPIT_URL
    ?? (isLocalSupabase() ? "http://127.0.0.1:54324" : "");
  if (!mailpit) return false;

  try {
    const response = await fetch(`${mailpit.replace(/\/$/, "")}/api/v1/send`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        From: { Email: "noreply@jinglebuddy.test", Name: "JingleBuddy" },
        To: [{ Email: message.to }],
        Subject: message.subject,
        Text: message.text,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
