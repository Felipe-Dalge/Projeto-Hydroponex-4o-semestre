#!/usr/bin/env bash
set -Eeuo pipefail
source "$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/common.sh"
if [[ $# == 0 && -t 0 ]]; then
    printf 'Hydroponex — XAMPP Linux\n1 — Instalar\n2 — Atualizar\n3 — Diagnosticar\n0 — Sair\n'
    read -r -p 'Opção: ' choice
    case "$choice" in
        1) ;; 2) exec bash "$HX_LINUX/update-hydroponex.sh" ;;
        3) exec bash "$HX_LINUX/diagnose-hydroponex.sh" ;; 0) exit 0 ;; *) hx_die 'Opção inválida.' ;;
    esac
fi
hx_main install "$@"
