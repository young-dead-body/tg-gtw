import { useCallback, useEffect, useState } from "react";
import { getSetting, putSetting } from "../lib/api-calls";
import { Skeleton } from "./Skeleton";

const CONSENT_SETTING = "consent.document_version";

export function SettingsTab() {
  const [consentVersion, setConsentVersion] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const setting = await getSetting(CONSENT_SETTING);
      setConsentVersion(setting.value);
      setError(null);
    } catch {
      // настройка ещё не задана — дефолт 1.0
      setConsentVersion("1.0");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!consentVersion.trim()) {
      setError("Версия не может быть пустой");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await putSetting(CONSENT_SETTING, consentVersion.trim());
      setMessage("Сохранено");
    } catch {
      setError("Не удалось сохранить настройку");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md space-y-4">
      <h2 className="font-mono text-sm font-bold uppercase tracking-[0.06em] text-ink">Настройки</h2>

      {loading ? (
        <div className="card space-y-3" aria-busy="true" aria-label="Загрузка настроек">
          <Skeleton className="h-3 w-56" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-10 w-28" />
        </div>
      ) : (
        <div className="card">
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
              Версия документа согласия (consent.document_version)
            </span>
            <input
              type="text"
              value={consentVersion}
              onChange={(e) => setConsentVersion(e.target.value)}
              aria-describedby="consent-version-hint"
              aria-invalid={!!error}
              className="input-field"
            />
            <span id="consent-version-hint" className="text-xs text-muted">
              При смене версии пользователям снова потребуется принять согласие.
            </span>
          </label>

          {error && <p role="alert" className="mt-3 text-sm font-medium text-error">{error}</p>}
          {message && <p role="status" className="mt-3 text-sm font-medium text-success">{message}</p>}

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={busy}
            className="btn-primary mt-4"
          >
            {busy ? "Сохранение..." : "Сохранить"}
          </button>
        </div>
      )}
    </div>
  );
}
