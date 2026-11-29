#!/usr/bin/env bash
# Armazenamento da homologação na branch órfã gh-pages (spec 006). Roda dentro do repositório.
# Uso: scripts/ci/store-branch.sh fetch --dest <d> [--init] [--remote origin]
#      scripts/ci/store-branch.sh push  --src <d> [--base <sha>] [--remote origin]
# Saída: 0 concluído; 1 erro inesperado, inclusive remoto inacessível; 2 uso incorreto;
# 4 armazenamento ausente, ou já existente com --init; 8 envio recusado.
set -Eeuo pipefail

readonly branch=gh-pages
readonly ref="refs/heads/$branch"

fail() {
  echo "Erro: $2" >&2
  exit "$1"
}

usage() {
  fail 2 "uso incorreto: $1. Uso: $0 fetch --dest <d> [--init] [--remote <r>] | push --src <d> [--base <sha>] [--remote <r>]"
}

trap 'fail 1 "falha inesperada na linha $LINENO."' ERR

command="${1:-}"
case "$command" in
  fetch | push) shift ;;
  *) usage 'comando ausente ou desconhecido' ;;
esac

remote=origin dest='' src='' base='' init=false
while [ "$#" -gt 0 ]; do
  option="$1"
  shift
  case "$command $option" in
    'fetch --init')
      init=true
      continue
      ;;
    'fetch --dest' | 'fetch --remote' | 'push --src' | 'push --base' | 'push --remote') ;;
    *) usage "opção desconhecida: $option" ;;
  esac
  [ -n "${1:-}" ] || usage "opção sem valor: $option"
  case "$option" in
    --dest) dest="$1" ;;
    --src) src="$1" ;;
    --base) base="$1" ;;
    --remote) remote="$1" ;;
  esac
  shift
done

# Índice e hooks próprios desta execução.
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git_dir="$(git rev-parse --absolute-git-dir)"

# Git com a pasta dada como cópia de trabalho e o índice próprio: a do repositório não muda, e os
# caminhos não dependem de onde o script foi chamado.
git_at() {
  local dir="$1"
  shift
  GIT_DIR="$git_dir" GIT_INDEX_FILE="$work/index" \
    git -C "$dir" --work-tree=. -c core.autocrlf=false "$@"
}

# Deixa em `head` o commit da branch no remoto, ou vazio se ela não existe.
read_head() {
  local out status=0
  out="$(git ls-remote --exit-code "$remote" "$ref")" || status=$?
  case "$status" in
    0) head="${out%%[[:space:]]*}" ;;
    2) head='' ;;
    *) fail 1 "remoto '$remote' inacessível." ;;
  esac
}

fetch_store() {
  [ -n "$dest" ] || usage 'fetch exige --dest'
  read_head
  if "$init"; then
    [ -z "$head" ] || fail 4 "a branch $branch já existe no remoto '$remote'."
    echo 'base='
    return
  fi
  [ -n "$head" ] || fail 4 "branch $branch ausente no remoto '$remote'."

  local sha
  git fetch --quiet --no-tags "$remote" "$ref"
  sha="$(git rev-parse FETCH_HEAD)"
  git cat-file -e "$sha:ledger.json" 2>/dev/null ||
    fail 4 "ledger.json ausente na $branch do remoto '$remote'."

  mkdir -p "$dest"
  git_at "$dest" read-tree "$sha"
  git_at "$dest" checkout-index --all
  echo "base=$sha"
}

push_store() {
  [ -n "$src" ] || usage 'push exige --src'
  read_head
  # Sem --base a branch não pode existir; com ele, tem de estar nesse commit.
  [ "$head" = "$base" ] ||
    fail 8 "envio recusado: a $branch no remoto '$remote' está em '${head:-ausente}', e o envio parte de '${base:-nenhum commit}'."
  [ -z "$base" ] || git fetch --quiet --no-tags "$remote" "$ref"

  # O commit leva exatamente o conteúdo de `src`, mesmo o que regras de exclusão esconderiam.
  local tree commit
  git_at "$src" add --all --force .
  tree="$(git_at "$src" write-tree)"
  commit="$(git -c user.name='github-actions[bot]' \
    -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit-tree --no-gpg-sign "$tree" ${base:+-p "$base"} \
    -m 'chore: atualiza o armazenamento da homologação')"

  # A branch pode mudar depois da conferência acima: apagada, o envio a recriaria; recuada, ele a
  # avançaria. O pre-push confere com o commit base o commit remoto que o próprio envio viu, e o
  # servidor só atualiza a referência se ela continuar nele.
  mkdir "$work/hooks"
  if [ -n "$base" ]; then
    # O `$seen` é expandido pelo hook, não aqui.
    # shellcheck disable=SC2016
    printf '#!/bin/sh\nread -r _ _ _ seen && [ "$seen" = "%s" ]\n' "$base" >"$work/hooks/pre-push"
    chmod +x "$work/hooks/pre-push"
  fi
  git -c core.hooksPath="$work/hooks" push --quiet "$remote" "$commit:$ref" ||
    fail 8 "envio recusado pelo remoto '$remote' na $branch."
}

case "$command" in
  fetch) fetch_store ;;
  push) push_store ;;
esac
