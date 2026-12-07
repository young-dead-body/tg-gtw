# Развёртывание Telegram Gateway на VPS

## Что понадобится

- Ubuntu/Debian VPS с публичным IPv4, root/sudo, свободными TCP 80 и 443.
  Рекомендуется от 2 ГБ ОЗУ; сборка Go и frontend может потребовать больше
  памяти, чем работа готовых контейнеров.
- Домен, например `gateway.example.com`: A-запись ведёт на IPv4 VPS.
  Удалите неверную AAAA-запись, если IPv6 на VPS не работает.
- Исходящий TCP 443 к `web.telegram.org`, `*.web.telegram.org` и, для
  бота, `api.telegram.org`. Для установки также нужны Docker Registry,
  репозитории пакетов и Let's Encrypt. У клиентов должен открываться
  HTTPS вашего домена. Домены DC1–DC5 для текущего транспорта не нужны.
- Открытые входящие TCP 80 (ACME и перенаправление на HTTPS), 443 (шлюз).
  Порт 18090 привязан только к `127.0.0.1`; PostgreSQL и Redis наружу
  не публикуются. На VPS с другим веб-сервером сначала освободите 80/443.

Проверьте DNS до установки:

```bash
getent ahostsv4 gateway.example.com
curl -I https://web.telegram.org
curl -I https://api.telegram.org
```

`api.telegram.org` может вернуть HTTP 404/401: это подтверждает соединение.
Таймаут, DNS или TLS ошибка означают, что прямой выход не готов.

## Установка

```bash
curl -fsSLO https://github.com/young-dead-body/tg-gtw/releases/latest/download/install.sh
sudo bash install.sh --domain gateway.example.com --email admin@example.com
```

Установщик релиза скачивает `telegram-gateway-vX.Y.Z.tar.gz` и `SHA256SUMS`
из GitHub Releases и проверяет SHA-256. При несовпадении он ничего не меняет.
Версия распаковывается в `/opt/telegram-gateway/releases/`, а
`/opt/telegram-gateway/current` указывает на активную версию. Общие `.env`,
сертификаты и дампы хранятся в `/opt/telegram-gateway/shared`. Затем
установщик запускает `scripts/install.sh` из релиза, который описан ниже.
Для конкретной версии добавьте `--version vX.Y.Z`.

В `.env` установщик добавляет `COMPOSE_PROJECT_NAME=telegram-gateway`, чтобы
все версии использовали одни Docker volumes. При переходе с установки через
`git clone` из каталога с другим именем сначала перенесите данные по разделу
«Данные и восстановление».

Скрипт запускается **на VPS**, создаёт `.env` из единственного шаблона,
заполняет случайные `POSTGRES_PASSWORD` и `BOT_API_TOKEN`, ставит Docker
Compose и certbot через apt при необходимости, собирает и запускает стек.
Для первой выдачи Let's Encrypt nginx временно использует самоподписанный
сертификат. После ACME-проверки скрипт подменяет его настоящим и
перезагружает nginx. Сертификат обновляется ежедневно через
`/etc/cron.d/telegram-gateway-cert`; его deploy hook вызывает тот же
`scripts/install.sh --reload-cert`. Права на `.env` и приватный ключ — 0600.

В конце первой установки выводятся `BOOTSTRAP_ADMIN_EMAIL` и
`BOOTSTRAP_ADMIN_PASSWORD`. Сохраните их и откройте
`https://gateway.example.com`. API создаёт администратора только при
отсутствии админов в БД. Повторная установка не меняет его пароль; если
вывод утрачен, смотрите `docker compose logs api` или
[сбросьте пароль](../gateway-admin.md). Лог контейнера содержит исходный
пароль: доступ к Docker и логам давайте только доверенным администраторам.

После установки:

```bash
docker compose ps
curl -fsS http://127.0.0.1:18090/health
curl -I https://gateway.example.com
docker compose logs --tail=100 telegram-proxy
```

В панели войдите под созданным админом, добавьте пользователей и проверьте
Telegram Web: QR-вход, сообщения и загрузку медиа. Установщик добавляет
`https://web.telegram.org/k` (Telegram Web K) в пул upstream-адресов только
если пул пуст. Админ может управлять им в панели. Корень
`https://web.telegram.org/` отдаёт старый Webogram: он обращается к
`venus.web.telegram.org/apiw1` напрямую, шлюз его не подменяет, а CSP
блокирует запрос, поэтому вход по номеру не работает. Не меняйте адрес
в пуле на корень без `/k`.

## Прямой доступ к Telegram и звонки

При `SOCKS5_ADDR=` прокси Telegram Web и его WebSocket-соединения с DC
открывают прямые исходящие соединения VPS. Бот при пустом
`BOT_HTTPS_PROXY` тоже обращается к Telegram напрямую. Для доступа
пользователя нужен только основной HTTPS-домен шлюза. Работа зависит от
доступности Telegram именно **из сети контейнеров**, DNS и исходящего TCP 443:
успешный `curl` на хосте полезен, но после установки проверьте реальный
QR-вход и сообщения через браузер.

Встроенный TURN-релей реализован с обязательным SOCKS5 UDP ASSOCIATE.
Поэтому при прямом доступе оставьте `TURN_ADDR` пустым.

> **Звонки при прямом выходе не работают** (отмечено владельцем на
> развёртывании 2026-11-07, остальные функции Telegram Web работали).
> Не рассчитывайте на звонки без отдельной настройки релея.

Голосовые и видеозвонки могут проходить через собственные ICE/TURN-серверы
Telegram, но из сетей с блокировками или строгим NAT они зависают на
«Соединение…». Для работы звонков потребуется отдельный SOCKS5
с UDP ASSOCIATE, публичный TURN endpoint и его TLS маршрутизация; эта
конфигурация не входит в стандартную установку.

Если прямой доступ исчезнет, задайте доступный контейнерам `SOCKS5_ADDR`
в `.env` и перезапустите стек через установщик. Для бота отдельно задайте
`BOT_HTTPS_PROXY=socks5://<host>:<port>`. Адрес `127.0.0.1` внутри контейнера
означает сам контейнер; используйте имя DNS/адрес прокси, доступный из
Compose-сети.

## Необязательный бот

Получите токен у @BotFather. В `.env` установите:

```dotenv
TG_BOT_ENABLED=true
BOT_TOKEN=<токен от BotFather>
COMPOSE_PROFILES=bot
```

Затем повторите `sudo bash install.sh` с текущей версией. Для выключения задайте
`TG_BOT_ENABLED=false`, очистите `COMPOSE_PROFILES` и повторите установку.
Значение переключателя также хранится в таблице настроек; если оно уже
изменялось в панели, проверьте там `telegram.bot`.

## Обновление, остановка, диагностика

```bash
curl -fsSLO https://github.com/young-dead-body/tg-gtw/releases/latest/download/install.sh
sudo bash install.sh                       # обновить до последнего релиза
sudo bash install.sh --version vX.Y.Z      # переустановить или откатить версию
cd /opt/telegram-gateway/current
docker compose ps
docker compose logs --tail=200 api telegram-proxy nginx
docker compose down                 # остановить, сохранив данные
```

Перед сменой версии установщик сохраняет дамп БД в
`/opt/telegram-gateway/shared/backups/before-<версия>-<время>.sql`. Если
новая версия не запустилась, он возвращает ссылку `current` и запускает
предыдущую версию. API отказывается работать со схемой БД новее своих
миграций. Для отката через изменение схемы сначала восстановите этот дамп.
Каталог `releases` хранит пять последних версий.

Повторный запуск сохраняет `.env`, существующий сертификат и Docker volumes.
Не используйте `docker compose down -v`: эта команда удаляет БД, Redis и
резервные копии. Для изменения настроек редактируйте `.env`, затем
повторно запускайте установщик. Секрет БД после создания volume не меняйте
без отдельной процедуры смены пароля в PostgreSQL.

Если ACME не проходит, проверьте DNS, входящий 80, Cloudflare proxy и
`docker compose logs nginx`; установщик можно повторить после исправления.
Проверка обновления сертификата: `sudo certbot renew --dry-run`.
Если API не отвечает, проверьте `docker compose logs migrate api postgres`.
Если Telegram Web недоступен, проверьте `docker compose logs telegram-proxy`,
DNS и исходящий TCP 443 из VPS; затем попробуйте вход в браузере без старого
Service Worker (очистите данные сайта). Для ограниченного VPS проверьте
`free -h` и `docker stats`.

### Встроенный обновлятор (панель → «Обновления»)

Кнопка «Обновить» в панели запускает сервис `update` (`infra/update`):
он делает `git pull`, `docker compose build` и пересоздаёт стек.

Пересоздание стека выполняется из **одноразового** контейнера на базе образа
обновлятора (в нём есть `docker` и `compose`), а не из самого сервиса
`update`. Иначе compose, пересоздавая контейнер `update`, останавливает
процесс, который сам же запускал `up`, и `api`/`web`/`nginx` остаются в
состоянии `Created` — сайт отдаёт 502. Путь к каталогу проекта на хосте
задаётся переменной `HOST_PROJECT_DIR` (по умолчанию `/opt/telegram-gateway`).

> ⚠️ **Важно:** источник bind-mount в compose резолвится демоном Docker
> хоста, а не внутри контейнера-хелпера. Поэтому каталог проекта надо
> монтировать в хелпер по **тому же абсолютному пути**, что и на хосте
> (`$HOST_PROJECT_DIR:$HOST_PROJECT_DIR`), и указывать compose `-f`/`-w` на
> этот путь. Если смонтировать проект в другой путь (например `/app`),
> compose запишет источники как `/app/...`, которых на хосте нет, и
> файловые маунты вроде `infra/nginx/nginx.conf` упадут с ошибкой
> `not a directory`.

Если обновление всё же оставило контейнеры остановленными, поднимите стек:

```bash
cd /opt/telegram-gateway
sudo docker compose --env-file .env up -d
```

Обновлятору нужны `docker-cli`, `compose` и `git` (уже в образе), а также
доступ к `/var/run/docker.sock` и каталогу проекта (bind-mount в compose).

## Данные и восстановление

PostgreSQL, Redis и автоматические SQL-дампы находятся в Docker volumes.
API делает дамп раз в `BACKUP_CRON_INTERVAL` (по умолчанию 24 часа) и
хранит `BACKUP_KEEP` копий в volume `backups`. Это тот же VPS:
для защиты от его потери регулярно копируйте дампы на отдельный хост.
Создать проверяемый дамп вручную:

```bash
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-acl' > gateway.sql
test -s gateway.sql
```

Восстанавливайте только в остановленный стек той же версии схемы.
Сначала сохраните текущую БД. Следующие команды удаляют текущую схему
на целевой машине; выполняйте их только после проверки дампа на отдельном
экземпляре:

```bash
docker compose stop api telegram-proxy
docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"'
docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < gateway.sql
docker compose up -d
```

Проверьте вход и данные после восстановления. Для паролей и пользователей используйте
[инструкцию администратора](../gateway-admin.md).
