import { useCallback, useEffect, useState } from "react";
import { getSetting, putSetting } from "../lib/api-calls";

const CONSENT_SETTING = "consent.document_version";

export function SettingsTab() {
  const [consentVersion, setConsentVersion] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const setting = await getSetting(CONSENT_SETTING);
      setConsentVersion(setting.value);
      setError(null);
    } catch {
      // настройка ещё не задана — дефолт 1.0
      setConsentVersion("1.0");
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
      <h2 className="text-lg font-bold text-slate-900">Настройки</h2>

      <div className="card p-6">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Версия документа согласия (consent.document_version)
          </span>
          <input
            type="text"
            value={consentVersion}
            onChange={(e) => setConsentVersion(e.target.value)}
            className="input-field"
          />
          <span className="text-xs text-slate-400">
            При смене версии пользователям снова потребуется принять согласие.
          </span>
        </label>

        {error && <p className="mt-3 text-sm font-medium text-red-500">{error}</p>}
        {message && <p className="mt-3 text-sm font-medium text-emerald-600">{message}</p>}

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={busy}
          className="btn-primary mt-4"
        >
          {busy ? "Сохранение..." : "Сохранить"}
        </button>
      </div>
    </div>
  );
}
