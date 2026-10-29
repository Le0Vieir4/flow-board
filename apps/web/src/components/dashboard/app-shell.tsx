"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { useNewBoardModalState } from "@/lib/commands";
import { trpcFetch } from "@/lib/api";
import { Icons } from "@flow/ui/icons";
import { LogoMark } from "@/components/auth/auth-shell";
import { SidebarContent, Sidebar } from "./sidebar";
import { NewBoardModal } from "./new-board-modal";
import { ToastStack } from "./toast-stack";
import { ShortcutsOverlay } from "./shortcuts-overlay";

export function AppShell({ children }: { children: ReactNode }) {
  const { open: newBoardOpen, setOpen: setNewBoardOpen } = useNewBoardModalState();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [verificationDismissed, setVerificationDismissed] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationError, setVerificationError] = useState("");
  const { user } = useAuth();

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "?" || e.key === "h") {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function resendVerification() {
    if (!user || resendingVerification) return;
    setResendingVerification(true);
    setVerificationError("");
    try {
      await trpcFetch("auth.resend-verification", { email: user.email });
      setVerificationSent(true);
    } catch (err) {
      setVerificationError(err instanceof Error ? err.message : "Could not resend the email.");
    } finally {
      setResendingVerification(false);
    }
  }

  return (
    <div className="flex min-h-dvh bg-bg">
      <Sidebar onAddBoard={() => setNewBoardOpen(true)} />
      <main className="min-w-0 flex-1">
        <div className="flex h-header-height items-center gap-3 border-b border-line-soft bg-panel px-4 min-[900px]:hidden">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setDrawerOpen(true)}
            className="flex h-8 w-8 items-center justify-center rounded-badge text-muted-foreground hover:bg-white/6 hover:text-foreground"
          >
            <Icons.MenuIcon size={18} />
          </button>
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <LogoMark />
            <span className="text-wordmark font-extrabold tracking-tighter">FlowBoard</span>
          </Link>
        </div>
        {children}
      </main>
      {drawerOpen && (
        <div className="fixed inset-0 z-50 max-[899px]:block min-[900px]:hidden">
          <button
            type="button"
            aria-label="Dismiss menu"
            className="absolute inset-0 cursor-default bg-black/60"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute top-0 left-0 h-full w-drawer border-r border-line bg-panel">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 right-3 flex h-8 w-8 items-center justify-center rounded-badge text-muted-foreground hover:bg-white/6 hover:text-foreground"
            >
              <Icons.CloseIcon size={15} />
            </button>
            <SidebarContent
              onNavigate={() => setDrawerOpen(false)}
              onAddBoard={() => {
                setDrawerOpen(false);
                setNewBoardOpen(true);
              }}
            />
          </div>
        </div>
      )}

      {user && !user.emailVerified && !verificationDismissed && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-40 flex w-[min(92vw,520px)] -translate-x-1/2 items-center gap-3 rounded-lg border border-warning/25 bg-panel-2/95 px-4 py-2.5 shadow-dropdown max-[899px]:left-3 max-[899px]:right-3 max-[899px]:w-auto max-[899px]:bottom-3 max-[899px]:px-3 max-[899px]:py-2 max-[899px]:gap-2 max-[899px]:-translate-x-0"
        >
          <Icons.MailIcon className="h-4 w-4 flex-shrink-0 text-warning" strokeWidth={2} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta-small">
              <span className="font-semibold text-warning">Verify your email</span>
              <span className="hidden min-[720px]:inline text-muted">
                {verificationSent ? "Email sent." : "Recover your account if you lose access."}
              </span>
              {!verificationSent ? (
                <button
                  type="button"
                  onClick={() => void resendVerification()}
                  disabled={resendingVerification}
                  className="font-semibold text-link hover:underline disabled:opacity-50"
                >
                  {resendingVerification ? "Sending…" : "Resend"}
                </button>
              ) : null}
            </div>
            {verificationError ? <p className="mt-0.5 text-meta-small text-error">{verificationError}</p> : null}
          </div>
          <button
            type="button"
            aria-label="Dismiss verification reminder"
            onClick={() => setVerificationDismissed(true)}
            className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-badge text-muted-foreground hover:bg-white/6 hover:text-foreground"
          >
            <Icons.CloseIcon size={13} />
          </button>
        </div>
      )}
      <ToastStack />
      {newBoardOpen && <NewBoardModal onClose={() => setNewBoardOpen(false)} />}
      <ShortcutsOverlay isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}