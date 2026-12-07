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
      <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-300 border-t-brand-600" />
          <p className="text-sm font-medium text-slate-400">Загрузка...</p>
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
