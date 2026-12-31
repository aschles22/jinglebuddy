type AuthLikeError = {
  message?: string;
  code?: string;
  status?: number;
} | null;

/**
 * Unknown or ineligible emails must look the same as a successful request.
 * Local GoTrue returns otp_disabled / "Signups not allowed for otp" when
 * shouldCreateUser is false and the address is not registered.
 */
export function isPrivacyPreservingMagicLinkError(error: AuthLikeError): boolean {
  if (!error) return false;
  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();
  return (
    code === "otp_disabled"
    || code === "user_not_found"
    || code === "signup_disabled"
    || message.includes("signups not allowed")
    || message.includes("user not found")
  );
}

export function isMagicLinkRateLimitError(error: AuthLikeError): boolean {
  if (!error) return false;
  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();
  return (
    error.status === 429
    || code === "over_email_send_rate_limit"
    || message.includes("only request this after")
  );
}
