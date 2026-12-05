# Правила разработки Telegram Gateway

Документ обязателен для людей и автоматических агентов. Правила для агентов
дополнительно описаны в [AGENTS.md](AGENTS.md).

## Стек и архитектура

| Компонент | Каталог | Технологии |
|---|---|---|
| API, cron, миграции | `api/` | Go (`api/go.mod`), PostgreSQL 17, Redis 7, sqlc |
| Telegram-прокси, TURN | `api/cmd/proxy`, `api/internal/proxy`, `api/internal/turnrelay` | Go |
| Бот | `bot/` | Go (`bot/go.mod`), telebot v3 |
| Веб-панель | `web/` | React, TypeScript, Vite, Vitest, Playwright |
| Развёртывание | `docker-compose.yml`, `infra/`, `install.sh`, `scripts/` | Docker Compose v2, nginx |

Подробности: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

- Пакеты `internal/` не импортируются между модулями `api` и `bot`. Бот общается с API только по HTTP и через Redis-канал событий.
- SQL пишется в `api/db/queries/*.sql`; код в `api/internal/db/` генерирует sqlc и вручную не правится.
- Изменение схемы БД оформляется парой миграций `api/migrations/NNNNNN_name.{up,down}.sql`. Применённые миграции не редактируются.
- Публичные документы 152-ФЗ существуют в двух копиях: `api/documents/*.md` и `docs/152-fz/*.md`. Копии должны совпадать.
- Новые зависимости, сервисы и инфраструктура добавляются только с обоснованием в PR (KISS, YAGNI).

## Стиль, форматирование, линтинг

Go: `gofmt`, `go vet`, `golangci-lint` v2.15.0 с конфигурацией `api/.golangci.yml`.
TypeScript: ESLint (`web/eslint.config.js`) без предупреждений, `tsc --noEmit`.
Shell: `bash`, `set -euo pipefail`, переменные в кавычках; `shellcheck`, если доступен.

## Команды проверки

Проверки API, Bot и Web опираются на `.github/workflows/ci.yml`. Команда Compose с тестовыми переменными и проверка синтаксиса скриптов ниже — локальные проверки.

```bash
# Каждый блок запускается из корня репозитория.
# API (Go). Для интеграционных тестов заранее задайте TEST_DATABASE_URL
# с адресом отдельной тестовой PostgreSQL. Без неё эти тесты будут пропущены.
(
  set -euo pipefail
  cd api
  test -z "$(gofmt -l .)"
  go vet ./...
  golangci-lint run ./...
  go test -p 1 ./...
  go build ./...
  go run github.com/sqlc-dev/sqlc/cmd/sqlc@v1.31.1 generate
  git diff --exit-code
  cmp documents/consent.md ../docs/152-fz/consent.md
  cmp documents/privacy-policy.md ../docs/152-fz/privacy-policy.md
)

# Бот
(cd bot && test -z "$(gofmt -l .)" && go vet ./... && go test ./... && go build ./...)

# Веб
(cd web && npm ci && npm run lint && npm run typecheck && npm run test && npm run build)
(cd web && npx playwright install chromium && npm run test:e2e)

# Развёртывание
BOT_API_TOKEN=local-check DOMAIN=example.invalid POSTGRES_PASSWORD=local-check \
  docker compose --env-file /dev/null config --quiet
(for script in scripts/*.sh; do bash -n "$script" || exit 1; done)
```

Без локального Go используйте контейнер с версией из `api/Dockerfile`, например
`docker run --rm -v "$PWD":/src -w /src/api golang:1.25-bookworm go test ./...`.

## Тестирование

- Каждое исправление дефекта сопровождается регрессионным тестом, который падает до исправления.
- Unit-тесты не обращаются к сети, Telegram и реальным сессиям. Используйте `httptest`, моки и синтетические данные.
- Тесты БД работают только с отдельной тестовой базой из `TEST_DATABASE_URL`.
- Изменения `install.sh` и `scripts/install.sh` проверяются в изолированном окружении: чистая установка, повторная установка, обновление, rollback, ошибка контрольной суммы.

## Обработка ошибок и логирование

- Ошибки возвращаются с контекстом (`fmt.Errorf("load user: %w", err)`); паника допустима только при невозможности старта.
- Клиенту не отдаются внутренние детали (SQL, стек, пути). Пишите в лог с уровнем, но без секретов.
- В логи не попадают пароли, токены, cookies, содержимое Telegram-сессий и лишние персональные данные.
- Ошибки Telegram API и прокси обрабатываются с таймаутами и ограничением повторов.

## Секреты и данные

- Секреты передаются через `.env` (права `600`) или переменные окружения. В репозитории хранится только `.env.example` без значений.
- Запрещено коммитить `.env`, ключи, сертификаты, дампы БД, бэкапы, логи, Telegram-сессии, состояние агентов.
- Перед коммитом проверьте `git diff --staged` на секреты. Если секрет попал в историю, считайте его скомпрометированным и замените; переписывание истории решает только владелец.

## Зависимости

- Go: `go get` с точной версией, затем `go mod tidy`; `go.sum` коммитится.
- Node: `npm install <pkg>@<version>`, `package-lock.json` коммитится, установка в CI через `npm ci`.
- GitHub Actions закрепляются на полный SHA коммита с комментарием версии.
- Перед добавлением зависимости проверьте лицензию, поддержку и `npm audit` / `govulncheck`.

## Документация

Пользовательские и административные изменения отражаются в `README.md`,
`docs/deploy/README.md`, `docs/gateway-admin.md`. Изменения API отражаются в
`api/docs/openapi.json`. Изменения поведения фиксируются в release notes PR.

## Definition of Ready

Задача готова к работе, если у неё есть ID (`TG-NNN`), цель, критерии приёмки,
которые можно проверить командой или тестом, известные зависимости и границы
изменений.

## Definition of Done

- Критерии приёмки выполнены и подтверждены тестами.
- Все команды из раздела «Команды проверки», относящиеся к затронутым компонентам, завершаются с кодом 0.
- Нет новых секретов, предупреждений линтера и уязвимостей high/critical.
- Документация обновлена.
- Review пройден; результаты проверок привязаны к SHA коммита.

## Code review

Reviewer проверяет соответствие критериям приёмки, корректность, безопасность
(аутентификация, авторизация, изоляция пользователей, утечки данных),
регрессии, тесты и документацию. Автор не одобряет собственный PR.
Изменение кода после одобрения требует повторной проверки.

## Git workflow

- Защищённые ветки: `main`, `master` и default branch. Изменения попадают в них только через Pull Request, merge выполняет владелец проекта.
- Одна задача — одна ветка от актуального `main`: `<type>/<ID>-<slug>`, где `type` — `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `ci`, `chore` или `wip`. Пример: `fix/TG-012-session-leak`.
- `wip/` — незавершённая работа, она не отправляется в remote.
- Ветка отправляется в `origin` только после приёмки задачи (проверки прошли, ревью одобрено) и только тем SHA, который был принят. Владелец открывает PR и делает merge в `main`.
- Небольшие осмысленные коммиты.
- Добавляйте в индекс только явно выбранные файлы (`git add <path>`). Не используйте `git add .` и `git commit -a`.
- Запрещены force push, `--force-with-lease`, `git push --mirror`, `--all`, `--tags`, удаление remote-веток и обход защит.

### Conventional Commits

`<type>(<scope>): <описание> (<ID задачи>)`, где `type` — `feat`, `fix`, `docs`,
`test`, `refactor`, `build`, `ci`, `chore`. Пример:

```
fix(auth): prevent session leakage (TG-012)
```

Несовместимые изменения помечаются `!` после типа и блоком `BREAKING CHANGE:`.

### Pull Request

PR содержит цель, ID задач, описание изменений, команды проверки с результатами,
риски, миграции, совместимость и ссылки на доказательства. Auto-merge запрещён.

## CI

Workflow `.github/workflows/ci.yml` запускается на PR и push в `main`. Он проверяет API, Bot, Web и конфигурацию Docker Compose. Workflow `.github/workflows/release.yml` запускается только на тег `vX.Y.Z` и создаёт черновик GitHub Release.

## Релизы

- Версии по SemVer: `MAJOR.MINOR.PATCH`, теги `vX.Y.Z`; pre-release `vX.Y.Z-rc.N`.
- Решение о публикации релиза и создание тега на коммите из `main` остаются за владельцем. После тега workflow собирает `telegram-gateway-vX.Y.Z.tar.gz`, `install.sh` и `SHA256SUMS` и создаёт черновик; публикует его владелец.
- Артефакты собирает `scripts/package-release.sh vX.Y.Z <каталог>`. Установка из релиза: корневой `install.sh`, который вызывает `scripts/install.sh` (см. [docs/deploy/README.md](docs/deploy/README.md)).
- Агенты и CI на рабочих ветках не создают и не отправляют релизные теги.
