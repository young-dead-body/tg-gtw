import { useCallback, useEffect, useState } from "react";
import { createUser, deleteUser, listUsers, updateUser } from "../lib/api-calls";
import { api } from "../lib/api";
import { downloadCsv, printPage } from "../lib/export";
import { useFeatures } from "../lib/features";
import { formatDateTime } from "../lib/format";
import type { CreateUserPayload, UpdateUserPayload, User } from "../lib/types";
import { Skeleton, SkeletonRow } from "./Skeleton";

interface UserFormState {
  first_name: string;
  last_name: string;
  middle_name: string;
  email: string;
  telegram: string;
  department: string;
  position: string;
  role: string;
  password: string;
  expires_at: string;
}

const emptyForm: UserFormState = {
  first_name: "",
  last_name: "",
  middle_name: "",
  email: "",
  telegram: "",
  department: "",
  position: "",
  role: "user",
  password: "",
  expires_at: "",
};

function UsersSkeleton() {
  return (
    <div aria-busy="true" aria-label="Загрузка пользователей">
      <div className="hidden overflow-hidden rounded-[6px] border border-line bg-surface md:block">
        <div className="border-b border-line bg-elevated px-4 py-3">
          <Skeleton className="h-3 w-32" />
        </div>
        <div className="divide-y divide-line">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonRow key={i} columns={6} />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2 md:hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card space-y-2">
            <div className="flex items-start justify-between gap-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function UsersTab() {
  const { telegram_bot: telegramEnabled } = useFeatures();
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<UserFormState | null>(null);
  const [editing, setEditing] = useState<User | null>(null);
  const [linkCode, setLinkCode] = useState<{ email: string; code: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setUsers((await listUsers()).users);
      setError(null);
    } catch {
      setError("Не удалось загрузить пользователей");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setForm({ ...emptyForm });
    setEditing(null);
  };

  const openEdit = (user: User) => {
    setForm({
      first_name: user.first_name,
      last_name: user.last_name,
      middle_name: user.middle_name,
      email: user.email,
      telegram: user.telegram,
      department: user.department,
      position: user.position,
      role: user.role,
      password: "",
      expires_at: user.expires_at,
    });
    setEditing(user);
  };

  const close = () => {
    setForm(null);
    setEditing(null);
  };

  const handleSubmit = async () => {
    if (!form) return;
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        const payload: UpdateUserPayload = {
          first_name: form.first_name,
          last_name: form.last_name,
          middle_name: form.middle_name,
          telegram: form.telegram,
          department: form.department,
          position: form.position,
          role: form.role,
          expires_at: form.expires_at || undefined,
        };
        if (form.password) payload.password = form.password;
        await updateUser(editing.id, payload);
      } else {
        const payload: CreateUserPayload = {
          first_name: form.first_name,
          last_name: form.last_name,
          middle_name: form.middle_name,
          email: form.email,
          telegram: form.telegram,
          department: form.department,
          position: form.position,
          role: form.role,
          expires_at: form.expires_at || undefined,
        };
        if (form.password) payload.password = form.password;
        await createUser(payload);
      }
      close();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить пользователя");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBlock = async (user: User) => {
    setBusy(true);
    setError(null);
    try {
      await updateUser(user.id, { blocked: !user.blocked_at });
      await load();
    } catch {
      setError("Не удалось изменить статус пользователя");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (user: User) => {
    if (!window.confirm(`Удалить пользователя ${user.email}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await deleteUser(user.id);
      await load();
    } catch {
      setError("Не удалось удалить пользователя");
    } finally {
      setBusy(false);
    }
  };

  const handleTelegramLink = (user: User) => {
    setBusy(true);
    setError(null);
    void api.post<{ code: string }>(`/users/${user.id}/telegram-link`, {})
      .then((result) => setLinkCode({ email: user.email, code: result.code }))
      .catch(() => setError("Не удалось получить код привязки"))
      .finally(() => setBusy(false));
  };

  const handleExport = () => {
    const headers = telegramEnabled
      ? ["Email", "ФИО", "Telegram", "Отдел", "Должность", "Роль", "Активен", "Заблокирован"]
      : ["Email", "ФИО", "Отдел", "Должность", "Роль", "Активен", "Заблокирован"];
    const rows = users.map((u) => {
      const row = [
        u.email,
        `${u.last_name} ${u.first_name} ${u.middle_name}`.trim(),
        u.department,
        u.position,
        u.role,
        u.is_active ? "да" : "нет",
        u.blocked_at ? "да" : "нет",
      ];
      if (telegramEnabled) {
        row.splice(2, 0, u.telegram);
      }
      return row;
    });
    downloadCsv("users.csv", headers, rows);
  };

  const actionBtn = "inline-flex min-h-8 items-center rounded-[3px] border border-line bg-surface px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.04em] transition-colors duration-150";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-mono text-sm font-bold uppercase tracking-[0.06em] text-ink">Пользователи</h2>
        <div className="flex flex-wrap gap-1 sm:gap-2">
          <button type="button" onClick={handleExport} className="btn-secondary">
            CSV
          </button>
          <button type="button" onClick={printPage} className="btn-secondary">
            PDF
          </button>
          <button type="button" onClick={openCreate} className="btn-primary">
            + Создать
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-error px-3 py-2 text-sm text-error">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="font-mono text-[10px] font-semibold uppercase underline underline-offset-2">Повторить</button>
        </div>
      )}

      {linkCode && (
        <div className="animate-fade-in rounded-[6px] border border-accent bg-surface p-4">
          <p className="text-sm font-medium text-ink">
            Код привязки для {linkCode.email} действует 15 минут. Передайте его сотруднику лично:
            в личном чате с ботом нужно отправить эту команду.
          </p>
          <p className="mt-2 break-all rounded-[4px] border border-line bg-active px-3 py-2 font-mono text-sm font-bold text-accent">/link {linkCode.code}</p>
          <button type="button" className="mt-2 font-mono text-[11px] font-medium text-accent underline underline-offset-2 hover:text-ink" onClick={() => setLinkCode(null)}>Скрыть код</button>
        </div>
      )}

      {loading ? (
        <UsersSkeleton />
      ) : users.length === 0 ? (
        <div className="card p-6 text-center text-sm text-ink-2">Пользователи не найдены</div>
      ) : (
        <>
          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-[6px] border border-line bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-elevated font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2">Email</th>
                  <th scope="col" className="px-4 py-2">ФИО</th>
                  {telegramEnabled && <th scope="col" className="px-4 py-2">Telegram</th>}
                  <th scope="col" className="px-4 py-2">Роль</th>
                  <th scope="col" className="px-4 py-2">Статус</th>
                  <th scope="col" className="px-4 py-2">Срок</th>
                  <th scope="col" className="px-4 py-2">Действия</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-line last:border-0 hover:bg-hover">
                    <td className="px-4 py-2 font-mono text-xs">{u.email}</td>
                    <td className="px-4 py-2">
                      {u.last_name} {u.first_name}
                    </td>
                    {telegramEnabled && <td className="px-4 py-2 font-mono text-xs">{u.telegram || "—"}</td>}
                    <td className="px-4 py-2 font-mono text-xs uppercase">{u.role}</td>
                    <td className="px-4 py-2.5">
                      {u.blocked_at ? (
                        <span className="badge-error">заблокирован</span>
                      ) : u.is_active ? (
                        <span className="badge-success">активен</span>
                      ) : (
                        <span className="badge-neutral">отключён</span>
                      )}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-ink-2">{formatDateTime(u.expires_at)}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => openEdit(u)} className={`${actionBtn} text-accent hover:border-accent`}>
                          Изменить
                        </button>
                        <button type="button" onClick={() => void handleToggleBlock(u)} className={`${actionBtn} text-warning hover:border-warning`}>
                          {u.blocked_at ? "Разблокировать" : "Заблокировать"}
                        </button>
                        {telegramEnabled && (
                          <button type="button" disabled={busy || !u.is_active} className={`${actionBtn} text-accent hover:border-accent disabled:opacity-40`} onClick={() => handleTelegramLink(u)}>
                            Привязать Telegram
                          </button>
                        )}
                        <button type="button" onClick={() => void handleDelete(u)} className={`${actionBtn} text-error hover:border-error`}>
                          Удалить
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <div className="flex flex-col gap-2 md:hidden">
            {users.map((u) => (
              <div key={u.id} className="card p-4">
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-sm font-semibold text-ink">{u.email}</p>
                    <p className="text-xs text-ink-2">
                      {u.last_name} {u.first_name} · {u.role}
                    </p>
                    {telegramEnabled && u.telegram && <p className="font-mono text-xs text-muted">{u.telegram}</p>}
                  </div>
                  <span
                    className={`badge ml-2 shrink-0 ${
                      u.blocked_at
                        ? "badge-error"
                        : u.is_active
                          ? "badge-success"
                          : "badge-neutral"
                    }`}
                  >
                    {u.blocked_at ? "заблокирован" : u.is_active ? "активен" : "отключён"}
                  </span>
                </div>
                {u.expires_at && <p className="mt-1 font-mono text-[10px] text-muted">Доступ до: {formatDateTime(u.expires_at)}</p>}
                <div className="mt-2 flex flex-wrap gap-1 border-t border-line pt-2">
                  <button type="button" onClick={() => openEdit(u)} className={`${actionBtn} text-accent`}>Изменить</button>
                  <button type="button" onClick={() => void handleToggleBlock(u)} className={`${actionBtn} text-warning`}>
                    {u.blocked_at ? "Разблокировать" : "Заблокировать"}
                  </button>
                  {telegramEnabled && (
                    <button type="button" disabled={busy || !u.is_active} className={`${actionBtn} text-accent disabled:opacity-40`} onClick={() => handleTelegramLink(u)}>
                      Привязать TG
                    </button>
                  )}
                  <button type="button" onClick={() => void handleDelete(u)} className={`${actionBtn} text-error`}>Удалить</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[var(--color-overlay)] p-4 pt-[10vh]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-form-title"
            className="w-full max-w-lg animate-fade-in rounded-[8px] border border-line bg-elevated p-5 sm:p-6"
          >
            <h3 id="user-form-title" className="font-mono text-sm font-bold uppercase tracking-[0.06em] text-ink">
              <span className="mr-1 text-accent" aria-hidden="true">❯</span>
              {editing ? "Редактирование пользователя" : "Новый пользователь"}
            </h3>
            <form
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSubmit();
              }}
            >
              <Field label="Имя" value={form.first_name} onChange={(v) => setForm({ ...form, first_name: v })} />
              <Field label="Фамилия" value={form.last_name} onChange={(v) => setForm({ ...form, last_name: v })} />
              <Field label="Отчество" value={form.middle_name} onChange={(v) => setForm({ ...form, middle_name: v })} />
              <Field
                label="Email"
                value={form.email}
                onChange={(v) => setForm({ ...form, email: v })}
                disabled={!!editing}
              />
              {telegramEnabled && (
                <Field label="Telegram" value={form.telegram} onChange={(v) => setForm({ ...form, telegram: v })} />
              )}
              <Field label="Отдел" value={form.department} onChange={(v) => setForm({ ...form, department: v })} />
              <Field label="Должность" value={form.position} onChange={(v) => setForm({ ...form, position: v })} />
              <label className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Роль</span>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="input-field"
                >
                  <option value="user">user</option>
                  <option value="admin">admin</option>
                </select>
              </label>
              <Field
                label={editing ? "Новый пароль (необязательно)" : "Пароль (необязательно)"}
                value={form.password}
                onChange={(v) => setForm({ ...form, password: v })}
                type="password"
              />
              <Field
                label="Срок доступа (YYYY-MM-DDTHH:MM:SSZ)"
                value={form.expires_at}
                onChange={(v) => setForm({ ...form, expires_at: v })}
              />
              <div className="col-span-1 mt-2 flex justify-end gap-2 sm:col-span-2">
                <button type="button" onClick={close} className="btn-secondary">
                  Отмена
                </button>
                <button type="submit" disabled={busy} className="btn-primary">
                  {busy ? "Сохранение..." : "Сохранить"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  disabled?: boolean;
}

function Field({ label, value, onChange, type = "text", disabled }: FieldProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</span>
      <input
        type={type}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="input-field"
      />
    </label>
  );
}
