#!/usr/bin/env bash
set -euo pipefail
[[ $# == 2 ]] || { echo 'Usage: package-release.sh vMAJOR.MINOR.PATCH output-dir' >&2; exit 2; }
tag=$1
[[ $tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-rc\.[0-9]+)?$ ]] || exit 2
out=$(realpath -m -- "$2")
mkdir -p -- "$out"
cd "$(dirname -- "${BASH_SOURCE[0]}")/.."
name="telegram-gateway-$tag.tar.gz"
git archive --format=tar HEAD -- .env.example docker-compose.yml api bot web infra scripts docs | gzip -n > "$out/$name"
install -m 755 install.sh "$out/install.sh"
(cd "$out"; sha256sum "$name" install.sh > SHA256SUMS)
