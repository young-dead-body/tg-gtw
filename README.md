# Service Gateway

Шлюз с веб-панелью, защищённым доступом.
Стандартное развёртывание выполняется **на том VPS, где работают контейнеры**.
Нужны только [docker-compose.yml](docker-compose.yml), [.env.example](.env.example)
и [scripts/install.sh](scripts/install.sh). В релиз они входят вместе с исходниками сервисов.
Полная инструкция: [развёртывание и эксплуатация](docs/deploy/README.md).

Быстрый запуск последнего релиза на чистом Ubuntu/Debian VPS:

```bash
curl -fsSLO https://github.com/young-dead-body/tg-gtw/releases/latest/download/install.sh
sudo bash install.sh --domain gateway.example.com --email admin@example.com
```

Перед запуском направьте A-запись домена на IPv4 VPS и откройте входящие
TCP 80/443. Установщик создаёт `.env`, генерирует секреты сервисов,
запускает контейнеры, выдаёт сертификат Let's Encrypt и печатает случайные
логин и пароль первого администратора. Пароль администратора в `.env`
не хранится. При повторном запуске учётка сохраняется; смена пароля:
[scripts/userctl.sh](scripts/userctl.sh) и [инструкция](docs/gateway-admin.md).

При прямом доступе VPS к Telegram оставьте `SOCKS5_ADDR` и
`BOT_HTTPS_PROXY` пустыми. Основные функции шлюза и Telegram Web работают
через исходящие соединения VPS. Для встроенного TURN-релея звонков нужен
SOCKS5 с UDP ASSOCIATE; при прямом выходе релей выключен, и **звонки не
работают**. Подробнее о сетевых проверках и звонках — в инструкции
развёртывания.
