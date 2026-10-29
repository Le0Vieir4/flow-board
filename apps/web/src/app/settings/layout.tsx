import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth/auth-provider";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
