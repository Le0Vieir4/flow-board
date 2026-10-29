"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, bootstrapAuth } from "@/hooks/useAuth";
import { closeRealtime } from "@/hooks/useRealtime";
import { refreshAccessToken } from "@/lib/api";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    bootstrapAuth();
  }, []);

  useEffect(() => {
    if (status !== "anonymous") return;
    closeRealtime();
    const redirect = pathname && pathname !== "/" ? `?redirect=${encodeURIComponent(pathname)}` : "";
    router.replace(`/login${redirect}`);
  }, [status, pathname, router]);

  useEffect(() => {
    if (status !== "authenticated") return;

    const extend = () => {
      void refreshAccessToken();
    };
    const interval = setInterval(extend, 10 * 60_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") extend();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [status]);

  if (status === "loading" || status === "anonymous") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-8 h-8 rounded-full border-3 border-primary border-t-transparent animate-spin" />
          <p className="text-[14px] text-muted-foreground">Loading…</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}