import type { AuthError } from "@supabase/supabase-js";

const messages: Record<string, string> = {
  invalid_credentials: "Email or password is incorrect.",
  email_not_confirmed: "Confirm your email address before signing in.",
  user_already_exists: "An account already exists for this email.",
  over_email_send_rate_limit:
    "Too many email requests. Please wait and try again.",
  over_request_rate_limit:
    "Too many requests. Please wait and try again.",
};

export function getAuthErrorMessage(error: AuthError | Error) {
  const code = "code" in error ? error.code : undefined;
  if (code && messages[code]) return messages[code];
  return error.message || "Something went wrong. Please try again.";
}
