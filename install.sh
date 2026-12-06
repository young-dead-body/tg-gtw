#!/usr/bin/env bash
# Install, upgrade, reinstall or roll back Telegram Gateway from GitHub Releases.
set -euo pipefail

repo=young-dead-body/tg-gtw
base=${TG_GATEWAY_RELEASE_URL:-https://github.com/$repo/releases/download}
home=${TG_GATEWAY_HOME:-/opt/telegram-gateway}
version=
args=()
die() { echo "Ошибка: $*" >&2; exit 1; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --version) [[ $# -ge 2 ]] || die "укажите версию после --version"; version=$2; shift 2 ;;
    -h|--help)
      echo "Использование: curl -fsSLO https://github.com/$repo/releases/latest/download/install.sh"
      echo "  sudo bash install.sh [--version vX.Y.Z] --domain gateway.example.com --email admin@example.com"
      echo "Без --version ставится последний опубликованный релиз; укажите старую версию для отката."
      exit 0 ;;
    *) args+=("$1"); shift ;;
  esac
done

[[ ${EUID} -eq 0 ]] || die "запустите через sudo/root"
for cmd in awk curl sha256sum tar; do command -v "$cmd" >/dev/null || die "нужна команда $cmd"; done
if [[ -z "$version" ]]; then
  latest=$(curl -fsSLI -o /dev/null -w '%{url_effective}' "https://github.com/$repo/releases/latest")
  version=${latest##*/}
fi
[[ "$version" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-rc\.[0-9]+)?$ ]] || die "неверная версия: $version"

name="telegram-gateway-$version.tar.gz"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
curl -fsSL --proto '=https,file' -o "$work/$name" "$base/$version/$name"
curl -fsSL --proto '=https,file' -o "$work/SHA256SUMS" "$base/$version/SHA256SUMS"
(cd "$work" && awk -v n="$name" '$2 == n' SHA256SUMS | sha256sum -c --strict -) ||
  die "контрольная сумма $name не совпала; установка остановлена"

mkdir -p "$home/releases" "$home/shared/certs" "$home/shared/certbot" "$home/shared/backups"
chmod 700 "$home/shared"
release="$version-$(date -u +%Y%m%d%H%M%S)"
mkdir "$work/release"
tar -xzf "$work/$name" -C "$work/release" --no-same-owner --no-same-permissions
[[ -f "$home/shared/.env" ]] || install -m 600 "$work/release/.env.example" "$home/shared/.env"
grep -q '^COMPOSE_PROJECT_NAME=' "$home/shared/.env" ||
  echo 'COMPOSE_PROJECT_NAME=telegram-gateway' >> "$home/shared/.env"
rm -rf "$work/release/infra/nginx/certs" "$work/release/infra/certbot"
ln -s "$home/shared/.env" "$work/release/.env"
ln -s "$home/shared/certs" "$work/release/infra/nginx/certs"
ln -s "$home/shared/certbot" "$work/release/infra/certbot"

previous=$(readlink "$home/current" 2>/dev/null || true)
if [[ -n "$previous" ]]; then
  dump="$home/shared/backups/before-$release.sql"
  if ! (cd "$home/$previous" && docker compose exec -T postgres sh -c \
    'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-acl') > "$dump" || [[ ! -s "$dump" ]]; then
    die "не удалось сохранить БД перед обновлением; запустите текущую версию и повторите"
  fi
  chmod 600 "$dump"
  echo "Резервная копия БД: $dump"
fi

mv "$work/release" "$home/releases/$release"
switch() { ln -sfn "$1" "$home/current.new"; mv -T "$home/current.new" "$home/current"; }
switch "releases/$release"
# Run the physical path so Compose recreates containers with this release's files.
if ! TG_GATEWAY_INSTALL_VERSION="$version" "$home/releases/$release/scripts/install.sh" "${args[@]}"; then
  if [[ -n "$previous" ]]; then
    switch "$previous"
    echo "Установка $version не удалась; возвращаю ${previous#releases/}" >&2
    "$home/$previous/scripts/install.sh" ||
      die "откат не удался; восстановите БД из ${dump:-резервной копии} по docs/deploy/README.md"
  fi
  die "установка $version не удалась"
fi

current=$(readlink "$home/current")
# Certificate renewal must survive pruning of this release directory.
cron=/etc/cron.d/telegram-gateway-cert
[[ ! -f "$cron" ]] || sed -i "s#$home/releases/$release/#$home/current/#g" "$cron"
find "$home/releases" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %f\n' | sort -rn | tail -n +6 |
  while read -r _ old; do
    [[ "releases/$old" == "$current" || "releases/$old" == "$previous" ]] || rm -rf -- "${home:?}/releases/$old"
  done
echo "Установлена версия $version: $home/current"
