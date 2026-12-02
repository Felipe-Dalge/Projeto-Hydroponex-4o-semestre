#!/usr/bin/env bash
# Biblioteca, sem efeitos ao ser incluída. Nunca executar com bash -x: há entradas secretas.
set +x
HX_LINUX=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
HX_SOURCE=$(cd -- "$HX_LINUX/../.." && pwd -P)
HX_XAMPP=/opt/lampp HX_HTTP_PORT= HX_DB_PORT= HX_COMPOSER= HX_CREDENTIALS= HX_LOG= HX_SMTP_CONFIG=
HX_YES=0 HX_DEMO=0 HX_BUILD= HX_JOB= HX_LOCKED=0 HX_MODE= HX_MAINTENANCE=65
umask 077
hx_log() { printf '%s\n' "$*"; }
hx_die() { hx_log "[ERRO] $*" >&2; exit 1; }
hx_root() { if (( EUID == 0 )); then "$@"; else sudo -n -- "$@"; fi; }
hx_php() { "$HX_PHP" "$HX_LINUX/runtime.php" "$@"; }
hx_admin() { hx_root "$HX_PHP" "$HX_LINUX/runtime.php" "$@"; }
hx_get() { hx_php get "$HX_JOB" "$1"; }
hx_confirm() {
    (( HX_YES == 1 )) && return 0
    [[ -t 0 ]] || hx_die 'Execução sem terminal: use --yes e --credentials-file privado, ou execute interativamente.'
    local answer; read -r -p "$1 [s/N]: " answer
    [[ $answer == s || $answer == S ]] || hx_die 'Operação cancelada; nenhum banco foi apagado.'
}
hx_help() {
    cat <<'HELP'
Hydroponex para XAMPP Linux (instalação, atualização ou diagnóstico).
  --xampp-path CAMINHO       Padrão: /opt/lampp
  --http-port PORTA          Porta HTTP já configurada no Apache
  --db-port PORTA            Porta já configurada no MariaDB/phpMyAdmin
  --composer ARQUIVO         Composer PHAR/script PHP; executado com o PHP do XAMPP
  --credentials-file JSON    Arquivo privado 0600: admin, password, appPassword, demoPassword
  --smtp-config-file JSON    SMTP opcional em arquivo privado 0600; preservado na configuração
  --demo                    Dados fictícios somente mediante opção explícita e banco vazio
  --yes                     Confirma a instalação/atualização sem perguntas
  --maintenance-seconds N    Espera após bloquear HTTP (padrão 65; 5–300)
  --log ARQUIVO             Relatório sanitizado fora de htdocs
  --help                    Esta ajuda
Não modifica portas globais, não instala servidores via apt e não apaga bancos.
HELP
}
hx_parse() {
    while (( $# )); do
        case "$1" in
            --xampp-path|--http-port|--db-port|--composer|--credentials-file|--log|--maintenance-seconds|--smtp-config-file)
                (( $# >= 2 )) || hx_die "Falta o valor de $1."
                case "$1" in
                    --xampp-path) HX_XAMPP=$2 ;; --http-port) HX_HTTP_PORT=$2 ;;
                    --db-port) HX_DB_PORT=$2 ;; --composer) HX_COMPOSER=$2 ;;
                    --credentials-file) HX_CREDENTIALS=$2 ;; --log) HX_LOG=$2 ;;
                    --maintenance-seconds) HX_MAINTENANCE=$2 ;;
                    --smtp-config-file) HX_SMTP_CONFIG=$2 ;;
                esac; shift 2 ;;
            --yes) HX_YES=1; shift ;; --demo) HX_DEMO=1; shift ;;
            --help|-h) hx_help; exit 0 ;; *) hx_die "Opção desconhecida: $1" ;;
        esac
    done
    [[ $HX_MAINTENANCE =~ ^[0-9]{1,3}$ ]] && (( 10#$HX_MAINTENANCE >= 5 && 10#$HX_MAINTENANCE <= 300 )) || hx_die 'Espera de manutenção deve ser de 5 a 300 segundos.'
    [[ $HX_MODE == install || $HX_DEMO == 0 ]] || hx_die '--demo é permitido somente na instalação explícita.'
}
hx_port_number() { [[ $1 =~ ^[0-9]{1,5}$ ]] && (( 10#$1 >= 1 && 10#$1 <= 65535 )); }
hx_binary() {
    local candidate
    for candidate in "$@"; do if [[ -x $HX_XAMPP/$candidate ]]; then printf '%s\n' "$HX_XAMPP/$candidate"; return; fi; done
    hx_die 'Executável obrigatório ausente no XAMPP. Reinstale o pacote oficial, sem substituir pelos binários do sistema.'
}
hx_setup() {
    [[ $(uname -s) == Linux ]] || hx_die 'Este instalador exige Linux. No Windows, utilize os arquivos BAT existentes.'
    [[ $(uname -m) == x86_64 ]] || hx_die 'O pacote XAMPP de destino exige Linux x86_64; esta arquitetura não foi homologada.'
    [[ -d $HX_XAMPP ]] || hx_die 'XAMPP não encontrado. Instale pelo site https://www.apachefriends.org/faq_linux.html e repita com --xampp-path.'
    local tool
    for tool in realpath mktemp ss curl stat getent awk grep sed cp sha256sum tr cut sort readlink basename chmod rm mkdir sleep df tee; do command -v "$tool" >/dev/null || hx_die "Ferramenta necessária ausente: $tool"; done
    HX_XAMPP=$(realpath -- "$HX_XAMPP")
    [[ $HX_XAMPP != / && $HX_XAMPP != *['"\$']* && $HX_XAMPP != *$'\n'* ]] || hx_die 'Caminho XAMPP inválido.'
    HX_PHP=$(hx_binary bin/php); HX_HTTPD=$(hx_binary bin/httpd)
    HX_MYSQL=$(hx_binary bin/mysql bin/mariadb); HX_MYSQLADMIN=$(hx_binary bin/mysqladmin bin/mariadb-admin)
    HX_DUMP=$(hx_binary bin/mysqldump bin/mariadb-dump)
    [[ -x $HX_XAMPP/lampp ]] || hx_die 'Gerenciador oficial lampp ausente.'
    [[ -f $HX_XAMPP/etc/httpd.conf && -f $HX_XAMPP/etc/my.cnf ]] || hx_die 'Configurações do XAMPP ausentes.'
    [[ $HX_SOURCE != "$HX_XAMPP/htdocs"* ]] || hx_die 'Extraia o repositório fora de htdocs antes de instalar.'
    if (( EUID != 0 )); then command -v sudo >/dev/null || hx_die 'sudo é necessário para publicar e gerenciar os serviços.'; sudo -v || hx_die 'Permissão administrativa não concedida.'; fi
    HX_BUILD=$(mktemp -d "${TMPDIR:-/tmp}/hydroponex-build.XXXXXXXX")
    HX_BUILD=$(realpath -- "$HX_BUILD")
    [[ $HX_BUILD != "$HX_XAMPP/htdocs"* && $HX_BUILD != "$HX_SOURCE/public"* ]] || hx_die 'Configure TMPDIR fora de htdocs e de public/.'
    HX_JOB=$HX_BUILD/job.json
    local free_kb
    free_kb=$(df -Pk -- "$HX_XAMPP" | awk 'NR==2 {print $4}')
    [[ $free_kb =~ ^[0-9]+$ ]] && (( free_kb >= 524288 )) || hx_die 'São necessários pelo menos 512 MiB livres, além do espaço de backups e dados.'
    # Sem fallback para PHP do sistema. Versão/extensões reais serão verificadas pelo helper.
    hx_php job "$HX_JOB" "$HX_XAMPP" "$HX_SOURCE" "$HX_HTTP_PORT" "$HX_DB_PORT" "$HX_MODE" "$HX_DEMO" "$HX_SMTP_CONFIG" "$$"
    if [[ -n $HX_LOG ]]; then
        hx_php log-path "$HX_LOG" "$HX_XAMPP" "$HX_SOURCE"
        (set -o noclobber; : > "$HX_LOG") || hx_die 'O log exige um arquivo novo; nada foi sobrescrito.'
        chmod 600 -- "$HX_LOG"
        exec > >(tee -a "$HX_LOG") 2>&1
    fi
    hx_log '[1/10] Verificando ambiente Linux'
    hx_log "[INFO] Arquitetura: $(uname -m). XAMPP: $HX_XAMPP"
    if [[ -r /etc/os-release ]]; then hx_log "[INFO] $(sed -n 's/^PRETTY_NAME=//p' /etc/os-release | tr -d '"')"; fi
    hx_php requirements
    hx_log '[2/10] Localizando XAMPP e validando configuração'
    hx_admin apache-info "$HX_JOB" >/dev/null || hx_die 'Configuração Apache inválida. Nenhuma configuração foi alterada.'
    HX_HTTP_PORT=$(hx_get http_port); HX_DB_PORT=$(hx_get db_port)
    hx_port_number "$HX_HTTP_PORT" && hx_port_number "$HX_DB_PORT" || hx_die 'Porta inválida.'
}
hx_check_port() {
    local port=$1 kind=$2 output pid exe found=0
    output=$(hx_root ss -H -ltnp "sport = :$port")
    [[ -n $output ]] || return 1
    while read -r pid; do
        [[ -n $pid ]] || continue; found=1
        exe=$(hx_root readlink -f -- "/proc/$pid/exe") || hx_die "Porta $port ocupada; processo não pôde ser identificado. Use sudo ss -ltnp."
        case "$kind:$(basename -- "$exe")" in
            apache:httpd|database:mysqld|database:mariadbd) ;;
            *) hx_die "Porta $port ocupada por $(basename -- "$exe") (PID $pid), incompatível com $kind. Revise ss/systemctl; nenhum processo foi encerrado." ;;
        esac
        [[ $exe == "$HX_XAMPP/"* ]] || hx_die "Porta $port pertence a outra instalação: $(basename -- "$exe") (PID $pid). Libere/configure as portas manualmente ou use portas alternativas já configuradas."
        if [[ $HX_MODE == diagnose ]]; then hx_log "[INFO] Porta $port: $(basename -- "$exe"), PID $pid, executável do XAMPP."; fi
    done < <(printf '%s\n' "$output" | grep -oE 'pid=[0-9]+' | cut -d= -f2 | sort -u)
    (( found == 1 )) || hx_die "Porta $port ocupada, sem identificação confiável. Execute sudo ss -ltnp."
    return 0
}
hx_service() {
    local kind=$1 port=$2 action=$3 attempt
    if hx_check_port "$port" "$kind"; then return; fi
    [[ $HX_MODE != diagnose ]] || hx_die "Serviço $kind parado na porta $port. O diagnóstico não inicia serviços."
    hx_log "[INFO] Iniciando somente $kind pelo gerenciador XAMPP."
    if ! hx_root "$HX_XAMPP/lampp" "$action" > "$HX_BUILD/service.log" 2>&1; then
        hx_admin logs "$HX_JOB"; hx_die "Falha ao iniciar $kind. Corrija porta, permissões ou engine; nenhum arquivo do banco foi removido."
    fi
    for attempt in {1..20}; do if hx_check_port "$port" "$kind"; then return; fi; sleep 1; done
    hx_admin logs "$HX_JOB"; hx_die "Serviço $kind não ficou disponível. Consulte os logs do XAMPP."
}
hx_services() {
    hx_log '[3/10] Validando Apache e PHP'
    # Verifica SSL também quando o XAMPP possui listener SSL configurado.
    local ssl_port
    ssl_port=$(hx_get ssl_port)
    if [[ -n $ssl_port ]]; then hx_check_port "$ssl_port" apache || true; fi
    hx_service apache "$HX_HTTP_PORT" startapache
    curl --noproxy '*' --connect-timeout 5 --max-time 10 -s -o /dev/null "http://127.0.0.1:$HX_HTTP_PORT/" || hx_die 'Apache não respondeu em HTTP.'
    hx_log '[4/10] Validando MariaDB'
    hx_service database "$HX_DB_PORT" startmysql
    "$HX_MYSQLADMIN" --no-defaults --protocol=tcp --host=127.0.0.1 --port="$HX_DB_PORT" ping > /dev/null 2>&1 || hx_die 'MariaDB não respondeu. Verifique logs e conexões; o diagnóstico não considera apenas o status do gerenciador.'
}
hx_credentials() {
    if [[ -n $HX_CREDENTIALS ]]; then
        hx_php credentials-file "$HX_JOB" "$HX_CREDENTIALS"
    else
        [[ -t 0 ]] || hx_die 'Informe --credentials-file privado ou execute em um terminal interativo.'
        local admin password app_password demo_password
        read -r -p 'Usuário administrativo MariaDB [root]: ' admin; admin=${admin:-root}
        read -r -s -p 'Senha administrativa MariaDB: ' password; printf '\n'
        read -r -s -p 'Senha de hydroponex_app existente (Enter para conta nova/configurada): ' app_password; printf '\n'
        demo_password=
        if (( HX_DEMO == 1 )); then read -r -s -p 'Senha exclusiva de demonstração (12–72 bytes): ' demo_password; printf '\n'; fi
        printf '%s\0%s\0%s\0%s' "$admin" "$password" "$app_password" "$demo_password" | hx_php credentials "$HX_JOB"
        unset password app_password demo_password
    fi
}
hx_dependencies() {
    hx_log '[6/10] Instalando dependências pelo composer.lock com PHP do XAMPP'
    local installer signature actual owner
    mkdir -p -- "$HX_BUILD/runtime"
    cp -- "$HX_SOURCE/composer.json" "$HX_SOURCE/composer.lock" "$HX_BUILD/runtime/"
    if [[ -z $HX_COMPOSER ]]; then
        HX_COMPOSER=$(command -v composer || true)
        if [[ -z $HX_COMPOSER ]]; then
            installer=$HX_BUILD/composer-setup.php
            curl --proto '=https' --tlsv1.2 --fail --silent --show-error https://getcomposer.org/installer -o "$installer"
            signature=$(curl --proto '=https' --tlsv1.2 --fail --silent --show-error https://composer.github.io/installer.sig)
            actual=$("$HX_PHP" -r 'echo hash_file("sha384",$argv[1]);' "$installer")
            [[ $actual == "$signature" ]] || hx_die 'Assinatura do instalador Composer inválida.'
            HX_COMPOSER=$HX_BUILD/composer.phar
            if (( EUID == 0 )); then hx_die 'Execute o instalador sem sudo; ele solicitará sudo somente quando necessário. Composer não será executado como root.'; fi
            "$HX_PHP" "$installer" --install-dir="$HX_BUILD" --filename=composer.phar --quiet
        fi
    fi
    [[ -f $HX_COMPOSER ]] || hx_die 'Informe --composer com o arquivo PHAR ou script PHP do Composer.'
    hx_php composer-file "$HX_COMPOSER"
    if (( EUID == 0 )); then
        owner=${SUDO_USER:-}
        [[ -n $owner && $owner != root ]] || hx_die 'Execute como usuário normal para instalar dependências sem privilégios administrativos.'
        chown -R -- "$owner" "$HX_BUILD"
        sudo -u "$owner" -- "$HX_PHP" "$HX_COMPOSER" install --working-dir="$HX_BUILD/runtime" --no-dev --prefer-dist --no-interaction --no-scripts --no-plugins
        sudo -u "$owner" -- "$HX_PHP" "$HX_COMPOSER" check-platform-reqs --working-dir="$HX_BUILD/runtime" --no-dev --no-plugins
    else
        "$HX_PHP" "$HX_COMPOSER" install --working-dir="$HX_BUILD/runtime" --no-dev --prefer-dist --no-interaction --no-scripts --no-plugins
        "$HX_PHP" "$HX_COMPOSER" check-platform-reqs --working-dir="$HX_BUILD/runtime" --no-dev --no-plugins
    fi
    hx_php dependencies "$HX_JOB"
}
hx_validate() {
    local work base path status
    work=$(hx_get work); base="http://127.0.0.1:$HX_HTTP_PORT/hydroponex"
    hx_admin probe "$HX_JOB"
    if ! hx_root curl --config "$(hx_get work)/curl.conf" --noproxy '*' --fail --silent --show-error --connect-timeout 5 --max-time 60 -o "$(hx_get work)/health.json"; then
        hx_admin unprobe "$HX_JOB"; hx_die 'Validação pelo Apache falhou; consulte o backup e o diagnóstico.'
    fi
    hx_admin verify "$HX_JOB"
    hx_admin unprobe "$HX_JOB"
    hx_root curl --noproxy '*' --fail --silent --show-error --max-time 15 "$base/" -o "$work/index.html"
    hx_root curl --noproxy '*' --fail --silent --show-error --max-time 15 "$base/php/api/session.php" -o "$work/session.json"
    hx_admin verify-pages "$HX_JOB"
    status=$(curl --noproxy '*' --silent --output /dev/null --max-time 10 --write-out '%{http_code}' "$base/php/api/auth/me.php")
    [[ $status == 401 ]] || hx_die 'A API privada não recusou uma requisição sem sessão.'
    for path in .env php/config/database.php php/services/users.php php/templates/reports/report.php php/storage/plantas.json server/router.php database/hydroponex.sql vendor/autoload.php; do
        status=$(curl --noproxy '*' --silent --output /dev/null --max-time 10 --write-out '%{http_code}' "$base/$path")
        [[ $status == 403 || $status == 404 ]] || hx_die "Proteção HTTP de arquivo interno não comprovada: $path"
    done
    hx_log '[OK] Página inicial, sessão/CSRF, acesso privado e bloqueio dos arquivos internos conferidos.'
}
hx_cleanup() {
    local status=$?
    trap - EXIT INT TERM
    if [[ -n $HX_JOB && -f $HX_JOB ]]; then
        hx_admin unprobe "$HX_JOB" || status=1
        if [[ $HX_MODE == diagnose ]]; then hx_admin diagnose-finish "$HX_JOB" || status=1; fi
        if (( HX_LOCKED == 1 )); then
            if (( status != 0 )); then hx_admin failed "$HX_JOB" || true; fi
            hx_admin unlock "$HX_JOB" || status=1
        fi
    fi
    if [[ -n $HX_BUILD && -d $HX_BUILD && $(basename -- "$HX_BUILD") == hydroponex-build.* ]]; then rm -rf -- "$HX_BUILD"; fi
    if (( status != 0 )); then printf '%s\n' '[ERRO] Operação incompleta. Dados não foram apagados. Não repita uma migração parcial sem consultar o backup.' >&2; fi
    exit "$status"
}
hx_main() {
    HX_MODE=$1; shift
    hx_parse "$@"
    trap hx_cleanup EXIT
    trap 'exit 130' INT
    trap 'exit 143' TERM
    hx_setup
    if [[ $HX_MODE == diagnose ]]; then
        hx_admin diagnosis "$HX_JOB" | while IFS= read -r line; do hx_log "$line"; done
        hx_services
        hx_admin diagnose-prepare "$HX_JOB"
        hx_validate
        hx_log '[OK] Diagnóstico concluído, sem alterações no banco ou configuração.'
        return
    fi
    hx_confirm 'Preparar Hydroponex neste XAMPP e preservar dados/configurações existentes?'
    hx_credentials
    HX_LOCKED=1; hx_admin prepare "$HX_JOB"
    hx_services
    hx_log '[5/10] Planejando banco e verificando dados existentes'
    hx_admin plan "$HX_JOB"
    if [[ $(hx_get up_to_date) == yes && $HX_DEMO == 0 ]]; then
        hx_validate; hx_admin unchanged "$HX_JOB"
        hx_log '[OK] Instalação já atualizada e validada; sem migrações ou republicação.'; return
    fi
    if [[ $(hx_get existing_database) == yes ]]; then hx_confirm 'Banco existente detectado. Autoriza backup e somente as migrações oficiais pendentes?'; fi
    hx_dependencies
    hx_log '[7/10] Criando backup antes de modificar banco/configuração'
    hx_admin maintenance "$HX_JOB"
    if [[ $(hx_get maintenance) == yes ]]; then
        local status second
        status=$(curl --noproxy '*' --silent --output /dev/null --max-time 10 --write-out '%{http_code}' "http://127.0.0.1:$HX_HTTP_PORT/hydroponex/php/api/session.php")
        [[ $status == 403 || $status == 503 ]] || hx_die 'Manutenção HTTP não foi comprovada; migrações não foram iniciadas.'
        hx_log "[INFO] Aguardando $HX_MAINTENANCE segundos para requisições em andamento. Suspenda também gravadores externos."
        for ((second=0; second<10#$HX_MAINTENANCE; second++)); do sleep 1; done
    fi
    hx_admin backup "$HX_JOB"
    if [[ $(hx_get existing_database) == yes ]]; then
        if ! hx_root "$HX_DUMP" --defaults-file="$(hx_get work)/client.cnf" --protocol=tcp --single-transaction --hex-blob --routines --events --triggers --default-character-set=utf8mb4 --result-file="$(hx_get work)/backup/database.sql" "$(hx_get database)" > "$HX_BUILD/dump.log" 2>&1; then hx_die 'Backup SQL falhou. Confira privilégios e espaço; o banco não foi migrado.'; fi
    fi
    hx_admin seal-backup "$HX_JOB"
    hx_admin database "$HX_JOB"
    hx_log '[8/10] Preparando publicação e configurações privadas'
    hx_admin stage "$HX_JOB"
    hx_log '[INFO] Configurando somente o diretório Hydroponex no Apache'
    hx_admin apache "$HX_JOB"
    if ! hx_root "$HX_HTTPD" -f "$HX_XAMPP/etc/httpd.conf" -t > "$HX_BUILD/apache.log" 2>&1; then hx_admin restore-apache "$HX_JOB"; hx_die 'Sintaxe Apache inválida. Configuração anterior restaurada.'; fi
    hx_admin publish "$HX_JOB"
    hx_root "$HX_XAMPP/lampp" reloadapache > "$HX_BUILD/reload.log" 2>&1 || hx_die 'Apache não recarregou. Consulte diagnóstico e backup.'
    hx_log '[9/10] Validando PHP/PDO, esquema, dependências e PDF através do Apache'
    hx_validate
    hx_admin finish "$HX_JOB"
    hx_log '[10/10] Instalação/atualização validada'
    hx_log "[OK] Acesse http://localhost:$HX_HTTP_PORT/hydroponex/"
    hx_log "[INFO] Backup privado: $(hx_get work)/backup"
    hx_log '[INFO] Convites exigem configuração SMTP própria. Não foram enviados e-mails nem criadas contas com senhas fixas.'
}
