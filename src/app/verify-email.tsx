import { Redirect } from "expo-router";

export default function NativeVerificationRedirect() {
  return <Redirect href="/(auth)/verify-email" />;
}
