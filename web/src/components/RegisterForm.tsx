import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { ApiClientError } from "../lib/api";
import { register } from "../lib/api-calls";
import { useFeatures } from "../lib/features";

const TELEGRAM_REGEXP = /^@?[a-zA-Z0-9_]{5,32}$/;
const EMAIL_REGEXP = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FormValues {
  first_name: string;
  last_name: string;
  middle_name: string;
  email: string;
  telegram: string;
  department: string;
  position: string;
  reason: string;
}

const EMPTY_FORM: FormValues = {
  first_name: "",
  last_name: "",
  middle_name: "",
  email: "",
  telegram: "",
  department: "",
  position: "",
  reason: "",
};

interface RegisterFormProps {
  onBack: () => void;
}

export function RegisterForm({ onBack }: RegisterFormProps) {
  const { telegram_bot: telegramEnabled } = useFeatures();
  const [values, setValues] = useState<FormValues>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const setField = (name: keyof FormValues) => (e: ChangeEvent<HTMLInputElement>) => {
    setValues((prev) => ({ ...prev, [name]: e.target.value }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const validate = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (!values.first_name.trim()) errors.first_name = "Обязательное поле";
    if (!values.last_name.trim()) errors.last_name = "Обязательное поле";
    if (!values.email.trim()) errors.email = "Обязательное поле";
    else if (!EMAIL_REGEXP.test(values.email.trim())) errors.email = "Некорректный email";
    if (values.telegram.trim() && !TELEGRAM_REGEXP.test(values.telegram.trim())) {
      errors.telegram = "Некорректный telegram username";
    }
    if (!values.reason.trim()) errors.reason = "Обязательное поле";
    return errors;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errors = validate();
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const payload: FormValues = {
        ...values,
        first_name: values.first_name.trim(),
        last_name: values.last_name.trim(),
        middle_name: values.middle_name.trim(),
        email: values.email.trim(),
        telegram: values.telegram.trim(),
        department: values.department.trim(),
        position: values.position.trim(),
        reason: values.reason.trim(),
      };
      const res = await register(payload);
      setSubmittedEmail(res.request.email);
    } catch (err) {
      if (err instanceof ApiClientError && err.fieldErrors) {
        const byField: Record<string, string> = {};
        for (const fe of err.fieldErrors) byField[fe.field] = fe.message;
        setFieldErrors(byField);
      } else if (err instanceof ApiClientError) {
        setFormError(err.message);
      } else {
        setFormError("Не удалось подключиться к серверу");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedEmail) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-hero px-4">
        <div className="w-full max-w-md animate-scale-in">
          <div className="card p-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
              <svg className="h-7 w-7 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Заявка отправлена</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-500">
              Заявка на доступ для{" "}
              <span className="font-semibold text-brand-600">{submittedEmail}</span>{" "}
              отправлена администратору. После одобрения вы сможете войти в систему.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="btn-primary mt-6"
            >
              На главную
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-hero px-4 py-10">
      <div className="w-full max-w-lg animate-scale-in">
        <div className="card p-6 sm:p-8">
          {/* Back button */}
          <button
            type="button"
            onClick={onBack}
            className="btn-ghost mb-4 -ml-2 text-xs"
          >
            <svg className="mr-1 h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
            </svg>
            На главную
          </button>

          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900">Регистрация</h1>
            <p className="mt-1 text-sm text-slate-500">
              Заполните заявку — администратор рассмотрит её вручную.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Имя"
                value={values.first_name}
                onChange={setField("first_name")}
                error={fieldErrors.first_name}
                autoComplete="given-name"
              />
              <Field
                label="Фамилия"
                value={values.last_name}
                onChange={setField("last_name")}
                error={fieldErrors.last_name}
                autoComplete="family-name"
              />
            </div>
            <Field
              label="Отчество"
              value={values.middle_name}
              onChange={setField("middle_name")}
              autoComplete="additional-name"
            />
            <Field
              label="Email"
              type="email"
              value={values.email}
              onChange={setField("email")}
              error={fieldErrors.email}
              autoComplete="email"
            />
            {telegramEnabled && (
              <Field
                label="Telegram"
                value={values.telegram}
                onChange={setField("telegram")}
                error={fieldErrors.telegram}
                placeholder="@username"
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Подразделение"
                value={values.department}
                onChange={setField("department")}
              />
              <Field label="Должность" value={values.position} onChange={setField("position")} />
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Причина доступа <span className="text-red-400">*</span>
              </span>
              <textarea
                value={values.reason}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, reason: e.target.value }));
                  setFieldErrors((prev) => {
                    if (!prev.reason) return prev;
                    const next = { ...prev };
                    delete next.reason;
                    return next;
                  });
                }}
                rows={3}
                className="input-field"
                placeholder="Опишите, для чего вам нужен доступ..."
              />
              {fieldErrors.reason && <span className="text-sm font-medium text-red-500">{fieldErrors.reason}</span>}
            </label>

            {formError && (
              <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary mt-2"
            >
              {submitting ? (
                <>
                  <svg className="mr-2 h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Отправка...
                </>
              ) : (
                "Отправить заявку"
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  error?: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
}

function Field({ label, value, onChange, error, type = "text", placeholder, autoComplete }: FieldProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</span>
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="input-field"
      />
      {error && <span className="text-sm font-medium text-red-500">{error}</span>}
    </label>
  );
}
