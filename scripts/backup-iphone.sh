#!/usr/bin/env bash
#
# whatstories — gera um backup NÃO-CRIPTOGRAFADO do iPhone via libimobiledevice.
#
# Uso:
#   npm run backup                 # backup em ~/iphone-backup
#   npm run backup -- /caminho     # backup em /caminho
#   npm run backup -- -y           # não pergunta nada (assume "sim")
#   npm run backup -- --repair     # refaz o emparelhamento do zero (unpair+pair)
#
# Variáveis de ambiente:
#   BACKUP_DIR   destino do backup (padrão: ~/iphone-backup)
#   IPHONE_UDID  força um aparelho específico (quando há vários conectados)
#   ASSUME_YES=1 não faz perguntas interativas
#   REPAIR=1     força refazer o emparelhamento (igual a --repair)
#
# Faz, em ordem: checa dependências, confere o daemon usbmuxd, detecta o
# aparelho, emparelha (Trust), garante que o backup NÃO é criptografado, roda o
# backup completo e mostra a pasta a selecionar no app. Em qualquer falha, para
# com uma mensagem explicando o que houve e como resolver.

set -uo pipefail

# ----------------------------------------------------------------------------
# Aparência
# ----------------------------------------------------------------------------
if [ -t 1 ]; then
  BOLD=$'\e[1m'; RED=$'\e[31m'; GREEN=$'\e[32m'; YELLOW=$'\e[33m'; BLUE=$'\e[34m'; DIM=$'\e[2m'; RESET=$'\e[0m'
else
  BOLD=""; RED=""; GREEN=""; YELLOW=""; BLUE=""; DIM=""; RESET=""
fi

step() { printf '\n%s==>%s %s%s%s\n' "$BLUE$BOLD" "$RESET" "$BOLD" "$1" "$RESET"; }
info() { printf '    %s\n' "$1"; }
ok()   { printf '    %s✓%s %s\n' "$GREEN" "$RESET" "$1"; }
warn() { printf '    %s!%s %s\n' "$YELLOW" "$RESET" "$1"; }
die() {
  printf '\n%sErro:%s %s\n' "$RED$BOLD" "$RESET" "$1" >&2
  if [ "$#" -gt 1 ] && [ -n "$2" ]; then printf '%s\n' "$2" >&2; fi
  exit 1
}

confirm() {
  # $1 = pergunta. Retorna 0 (sim) / 1 (não). ASSUME_YES=1 -> sim sem perguntar;
  # sem terminal interativo -> não (nunca assume "sim" implicitamente).
  [ "$ASSUME_YES" = "1" ] && return 0
  if ! { exec 3</dev/tty; } 2>/dev/null; then return 1; fi
  printf '    %s [s/N] ' "$1"
  local reply=""
  IFS= read -r reply <&3 || reply=""
  exec 3<&- 2>/dev/null
  case "$reply" in [sSyY]*) return 0 ;; *) return 1 ;; esac
}

print_help() {
  # Imprime o cabeçalho de comentários (a partir da linha 3) até a primeira
  # linha que não seja comentário.
  awk 'NR>=3 { if ($0 ~ /^#/) { sub(/^# ?/, ""); print } else exit }' "$0"
}

# ----------------------------------------------------------------------------
# Argumentos
# ----------------------------------------------------------------------------
ASSUME_YES="${ASSUME_YES:-0}"
UDID_OVERRIDE="${IPHONE_UDID:-}"
REPAIR="${REPAIR:-0}"
ARG_DIR=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    -y|--yes) ASSUME_YES=1 ;;
    -r|--repair) REPAIR=1 ;;
    -u|--udid) shift; UDID_OVERRIDE="${1:-}" ;;
    -h|--help) print_help; exit 0 ;;
    -*) die "opção desconhecida: $1" "Use --help para ver as opções." ;;
    *) ARG_DIR="$1" ;;
  esac
  shift
done

# Refaz o emparelhamento do zero: remove o registro antigo (causa comum de travar
# em "Waiting for passcode...") e pareia de novo. Exige Confiar + código no iPhone.
fresh_pair() {
  info "Limpando o emparelhamento antigo e pareando de novo…"
  idevicepair -u "$UDID" unpair >/dev/null 2>&1 || true
  info "DESBLOQUEIE o iPhone. Quando aparecer \"Confiar neste computador?\", toque"
  info "em Confiar e digite o código NA TELA do aparelho."
  info "(Se o terminal mostrar \"Waiting for passcode...\", é isso que ele espera.)"
  # Sem captura em $(): o prompt do idevicepair precisa aparecer ao vivo.
  idevicepair -u "$UDID" pair || true
}

BACKUP_DIR="${ARG_DIR:-${BACKUP_DIR:-$HOME/iphone-backup}}"

printf '%swhatstories — backup do iPhone%s\n' "$BOLD" "$RESET"

# ----------------------------------------------------------------------------
# 1. Dependências
# ----------------------------------------------------------------------------
step "Verificando dependências"
declare -A need_pkg=()
for tool in idevice_id idevicepair ideviceinfo idevicebackup2; do
  if ! command -v "$tool" >/dev/null 2>&1; then need_pkg[libimobiledevice]=1; fi
done
if ! command -v usbmuxd >/dev/null 2>&1 \
   && ! systemctl list-unit-files 2>/dev/null | grep -q '^usbmuxd'; then
  need_pkg[usbmuxd]=1
fi

if [ "${#need_pkg[@]}" -gt 0 ]; then
  pkgs="${!need_pkg[*]}"
  warn "Faltando: $pkgs"
  if command -v pacman >/dev/null 2>&1; then
    if confirm "Instalar agora com: sudo pacman -S --needed $pkgs ?"; then
      # shellcheck disable=SC2086
      sudo pacman -S --needed $pkgs || die "falha ao instalar as dependências."
    else
      die "instale as dependências e rode novamente:" "    sudo pacman -S --needed $pkgs"
    fi
  else
    die "gerenciador de pacotes não-pacman detectado." "    Instale manualmente: $pkgs"
  fi
fi
ok "libimobiledevice + usbmuxd presentes"

# ----------------------------------------------------------------------------
# 2. Daemon usbmuxd
# ----------------------------------------------------------------------------
step "Conferindo o daemon usbmuxd"
if systemctl is-active --quiet usbmuxd 2>/dev/null || pgrep -x usbmuxd >/dev/null 2>&1; then
  ok "usbmuxd em execução"
else
  warn "usbmuxd não parece ativo (pode ser ativado sob demanda pelo socket)."
  if command -v systemctl >/dev/null 2>&1 && confirm "Tentar iniciar com: sudo systemctl start usbmuxd ?"; then
    sudo systemctl start usbmuxd 2>/dev/null \
      && ok "iniciado" \
      || warn "não foi possível iniciar; seguindo (a detecção abaixo confirma)."
  fi
fi

# ----------------------------------------------------------------------------
# 3. Detectar o aparelho
# ----------------------------------------------------------------------------
step "Procurando o iPhone"
info "Conecte o cabo e DESBLOQUEIE o aparelho."
udids="$(idevice_id -l 2>/dev/null || true)"
if [ -z "$udids" ]; then
  die "nenhum dispositivo detectado." "  - Desbloqueie o iPhone e toque em \"Confiar\" se aparecer o aviso.
  - Use um cabo de DADOS bom, direto numa porta USB (evite hubs).
  - Reinicie o daemon:  sudo systemctl restart usbmuxd
  - Liste de novo:      idevice_id -l"
fi

if [ -n "$UDID_OVERRIDE" ]; then
  UDID="$UDID_OVERRIDE"
  printf '%s\n' "$udids" | grep -qx "$UDID" \
    || die "o UDID informado ($UDID) não está na lista de conectados:" "$udids"
else
  count="$(printf '%s\n' "$udids" | grep -c .)"
  UDID="$(printf '%s\n' "$udids" | head -n1)"
  if [ "$count" -gt 1 ]; then
    warn "Vários dispositivos conectados; usando o primeiro."
    info "Para escolher outro:  IPHONE_UDID=<udid> npm run backup"
  fi
fi
ok "UDID: $UDID"
name="$(ideviceinfo -u "$UDID" -k DeviceName 2>/dev/null || true)"
[ -n "$name" ] && info "Aparelho: $name"

# ----------------------------------------------------------------------------
# 4. Emparelhamento (Trust)
# ----------------------------------------------------------------------------
step "Emparelhando com o aparelho"
if [ "$REPAIR" = "1" ]; then
  # Forçado pelo usuário: refaz do zero mesmo que o validate atual passe (um
  # registro velho pode validar e ainda travar em "Waiting for passcode...").
  fresh_pair
  idevicepair -u "$UDID" validate >/dev/null 2>&1 \
    || die "emparelhamento não confirmado." "  Desbloqueie o iPhone, toque em \"Confiar\" e rode de novo."
  ok "emparelhado (registro renovado)"
elif idevicepair -u "$UDID" validate >/dev/null 2>&1; then
  ok "já emparelhado e confiável"
else
  # validate falhou: o registro está ausente ou corrompido -> limpa e pareia.
  fresh_pair
  if ! idevicepair -u "$UDID" validate >/dev/null 2>&1; then
    die "emparelhamento não confirmado." "  Desbloqueie o iPhone, toque em \"Confiar\" e rode o script de novo."
  fi
  ok "emparelhado"
fi

# ----------------------------------------------------------------------------
# 5. Garantir backup NÃO criptografado
# ----------------------------------------------------------------------------
step "Conferindo que o backup NÃO será criptografado"
willenc="$(ideviceinfo -u "$UDID" -q com.apple.mobile.backup -k WillEncrypt 2>/dev/null | tr -d '[:space:]')"
case "$willenc" in
  true|True|TRUE|1|yes)
    die "o backup deste aparelho está como CRIPTOGRAFADO." "  O whatstories só lê backups SEM criptografia.
  Desative a criptografia (requer a senha atual do backup) e rode de novo:
      idevicebackup2 -u $UDID encryption off \"$BACKUP_DIR\""
    ;;
  ""|false|False|FALSE|0|no)
    if [ -z "$willenc" ]; then
      warn "não foi possível confirmar o status de criptografia; seguindo."
    else
      ok "criptografia desligada"
    fi
    ;;
  *)
    warn "status de criptografia desconhecido ('$willenc'); seguindo."
    ;;
esac

# ----------------------------------------------------------------------------
# 6. Backup
# ----------------------------------------------------------------------------
step "Gerando o backup completo"
mkdir -p "$BACKUP_DIR" || die "não foi possível criar a pasta $BACKUP_DIR"
info "Destino: $BACKUP_DIR"
info "Mantenha o iPhone DESBLOQUEADO e conectado. Isso pode demorar bastante…"
info "Dica: desative o Bloqueio Automático (Ajustes > Tela e Brilho)."
if ! idevicebackup2 -u "$UDID" backup --full "$BACKUP_DIR"; then
  die "o backup falhou." "  - Mantenha o aparelho desbloqueado durante TODO o processo.
  - Se travar em \"Waiting for passcode to be entered on the device\", desbloqueie
    o iPhone; se persistir, refaça o emparelhamento:
        npm run backup -- --repair
  - Se aparecer \"Could not start service\", seu libimobiledevice pode ser mais
    antigo que o iOS do aparelho. No Arch/CachyOS, instale do AUR:
        yay -S libimobiledevice-git libplist-git
  - Depois tente novamente:  npm run backup"
fi
ok "backup concluído"

# ----------------------------------------------------------------------------
# 7. Verificar e orientar
# ----------------------------------------------------------------------------
RESULT_DIR="$BACKUP_DIR/$UDID"
if [ ! -f "$RESULT_DIR/Manifest.db" ]; then
  die "o backup terminou, mas Manifest.db não foi encontrado." "  Esperado em: $RESULT_DIR
  O backup pode estar incompleto — tente rodar de novo."
fi

step "Pronto!"
ok "Backup salvo em: $RESULT_DIR"
printf '\n    %sNo app, clique em "Selecionar backup" e escolha esta pasta:%s\n' "$BOLD" "$RESET"
printf '    %s%s%s\n\n' "$GREEN$BOLD" "$RESULT_DIR" "$RESET"
info "Inicie o app com:  npm run dev"
