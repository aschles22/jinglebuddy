import { describe, expect, it } from "vitest";
import {
  isMagicLinkRateLimitError,
  isPrivacyPreservingMagicLinkError,
} from "@/lib/supabase/magic-link-privacy";

describe("magic-link privacy classification", () => {
  it("treats unknown-account OTP failures as non-enumerating", () => {
    expect(isPrivacyPreservingMagicLinkError({ code: "otp_disabled", message: "Signups not allowed for otp", status: 422 })).toBe(true);
    expect(isPrivacyPreservingMagicLinkError({ code: "user_not_found", message: "User not found" })).toBe(true);
    expect(isPrivacyPreservingMagicLinkError({ message: "redirect not allowed" })).toBe(false);
  });

  it("treats email-send rate limits as non-enumerating", () => {
    expect(isMagicLinkRateLimitError({ code: "over_email_send_rate_limit", status: 429 })).toBe(true);
    expect(isMagicLinkRateLimitError({ message: "redirect not allowed", status: 400 })).toBe(false);
  });
});
