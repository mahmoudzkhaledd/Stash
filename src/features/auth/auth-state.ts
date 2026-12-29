import type { Session } from "@supabase/supabase-js";

export function isEmailVerified(session: Session | null) {
  if (!session?.user) return false;
  return Boolean(session.user.email_confirmed_at || session.user.confirmed_at);
}
