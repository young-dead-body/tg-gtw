import { useEffect, useState } from "react";
import { Account } from "./components/Account";
import { ResetPassword } from "./components/ResetPassword";
import { AdminPanel } from "./components/AdminPanel";
import { ConsentBanner } from "./components/ConsentBanner";
import { Landing } from "./components/Landing";
import { LoginForm } from "./components/LoginForm";
import { RegisterForm } from "./components/RegisterForm";
import { getConsentInfo, getMe } from "./lib/api-calls";
import { hasConsent, markConsent } from "./lib/consent";
import { FeaturesProvider } from "./lib/features";
import { redirectToTg } from "./lib/navigation";
import { getStoredTheme, applyTheme } from "./lib/theme";
import type { User } from "./lib/types";

type View = "landing" | "login" | "register" | "admin" | "account";

export function App() {
  // Apply saved theme before first render to avoid flash
  const saved = getStoredTheme();
  if (typeof document !== "undefined") {
    applyTheme(saved);
    // Listen for system theme changes
    if (saved === "system" && typeof window !== "undefined" && window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const handler = () => applyTheme("system");
      mq.addEventListener("change", handler);
    }
  }

  const [resetToken] = useState(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("reset");
    return token;
  });
  useEffect(() => {
    if (resetToken) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, [resetToken]);
  if (resetToken) return <ResetPassword token={resetToken} />;
  return (
    <FeaturesProvider>
      <AppContent />
    </FeaturesProvider>
  );
}

function AppContent() {
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>("landing");
  const [account, setAccount] = useState<User | null>(null);
  const [admin, setAdmin] = useState<User | null>(null);
  const [activeAdminTab, setActiveAdminTab] = useState<import("./components/AdminPanel").AdminTab>("dashboard");
  const [documentVersion, setDocumentVersion] = useState("1.0");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [serverConsentRequired, setServerConsentRequired] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      let sessionUser: User | null = null;
      try {
        const me = await getMe();
        if (cancelled) return;
        if (new URLSearchParams(window.location.search).get("account") === "1") {
          setAccount(me.user); setView("account"); setLoading(false); return;
        }
        if (me.user.role === "admin") {
          setAdmin(me.user);
          setView("admin");
          // Deep-link: /update/ → admin panel with update tab
          if (window.location.pathname.startsWith("/update")) {
            setActiveAdminTab("update");
          }
          setLoading(false);
          return;
        }
        if (!me.consent_required) {
          redirectToTg();
          return;
        }
        sessionUser = me.user;
      } catch {
        // no active session — stay on the landing page
      }

      try {
        const info = await getConsentInfo();
        if (cancelled) return;
        setDocumentVersion(info.document_version);
        setConsentAccepted(hasConsent(info.document_version));
        if (sessionUser) setServerConsentRequired(true);
      } catch {
        // fall back to the default version if the API is unreachable
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    boot();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleConsentAccepted = (version: string) => {
    setDocumentVersion(version);
    markConsent(version);
    setConsentAccepted(true);
    if (serverConsentRequired) {
      redirectToTg();
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg px-4">
        <div className="w-full max-w-[320px] rounded-[6px] border border-line bg-surface p-4 font-mono text-xs text-ink-2">
          <p className="flex items-center gap-1 text-ink">
            <span className="text-accent">❯</span>
            <span>~/tg-gtw</span>
          </p>
          <div className="mt-3 space-y-2" aria-hidden="true">
            <div className="skeleton h-3 w-3/4" />
            <div className="skeleton h-3 w-2/3" />
            <div className="skeleton h-3 w-1/2" />
          </div>
          <p className="mt-3 flex items-center gap-1 text-muted">
            <span className="animate-cursor-blink text-accent">▍</span>
            <span>загрузка…</span>
          </p>
          <div className="skeleton mt-3 h-9 w-full" aria-hidden="true" />
        </div>
      </main>
    );
  }

  if (view === "account" && account) return <Account user={account} />;

  if (view === "admin" && admin) {
    return (
      <AdminPanel
        admin={admin}
        initialTab={activeAdminTab}
        onLoggedOut={() => {
          setAdmin(null);
          setView("landing");
        }}
      />
    );
  }

  if (view === "login") {
    return (
      <LoginForm
        onSuccess={(result) => {
          if (result.user.role === "admin") {
            setAdmin(result.user); setView("admin");
          } else if (result.consent_required) {
            setServerConsentRequired(true);
            setView("landing");
          } else {
            redirectToTg();
          }
        }}
        onBack={() => setView("landing")}
      />
    );
  }

  if (view === "register") {
    return <RegisterForm onBack={() => setView("landing")} />;
  }

  return (
    <>
      <Landing
        onLogin={() => setView("login")}
        onRegister={() => setView("register")}
        loginEnabled={consentAccepted && !serverConsentRequired}
      />
      {(!consentAccepted || serverConsentRequired) && (
        <ConsentBanner documentVersion={documentVersion} onAccepted={handleConsentAccepted} />
      )}
    </>
  );
}
