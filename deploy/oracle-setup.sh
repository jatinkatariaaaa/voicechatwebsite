#!/usr/bin/env bash
# =====================================================================
#  Voxly realtime server — one-shot setup for a fresh Ubuntu VM
#  (made for Oracle Cloud Always Free; works on any Ubuntu 22.04/24.04)
#
#  EASIEST: paste these two lines into Oracle's "cloud-init script" box
#  (Create instance -> Show advanced options -> Management):
#
#     #!/bin/bash
#     curl -fsSL https://raw.githubusercontent.com/jatinkatariaaaa/voicechatwebsite/main/deploy/oracle-setup.sh | bash
#
#  On a VM that already exists (SSH in, then):
#     curl -fsSL https://raw.githubusercontent.com/jatinkatariaaaa/voicechatwebsite/main/deploy/oracle-setup.sh | sudo bash
#
#  What it does: opens the firewall, installs Docker, downloads the code,
#  writes deploy/.env (generates secrets, detects the public/private IP,
#  picks a free HTTPS address <ip>.sslip.io), starts server + Caddy + coturn.
#  Safe to run again: keeps your secrets, pulls the latest code, restarts.
#
#  Optional settings (put them before `bash`, e.g. `... | VOICE_DOMAIN=voice.site.com bash`):
#    VOICE_DOMAIN     your own domain for the server (default: <public-ip>.sslip.io)
#    ALLOWED_ORIGINS  website origin(s), comma separated (default: https://voicechatwebsite.vercel.app)
#    BRANCH           git branch to deploy (default: main)
# =====================================================================
set -Eeuo pipefail

REPO_URL="${REPO_URL:-https://github.com/jatinkatariaaaa/voicechatwebsite.git}"
BRANCH="${BRANCH:-main}"
APP_DIR="${APP_DIR:-/opt/voxly}"
ALLOWED_ORIGINS="${ALLOWED_ORIGINS:-https://voicechatwebsite.vercel.app}"
SKIP_FIREWALL="${SKIP_FIREWALL:-0}"
HTTPS_CHECKS="${HTTPS_CHECKS:-18}" # x 10 s to wait for the HTTPS certificate
LOG_FILE="${LOG_FILE:-/var/log/voxly-setup.log}"
INFO_FILE="${INFO_FILE:-/root/voxly-info.txt}"

log() { printf '\n[voxly-setup] %s\n' "$*"; }
die() { printf '\n[voxly-setup] ERROR: %s\n' "$*" >&2; exit 1; }
apt_get() { apt-get -o DPkg::Lock::Timeout=600 -y -qq "$@"; }

is_ipv4() { [[ "$1" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; }

detect_public_ip() {
  local ip url
  for url in https://api.ipify.org https://ifconfig.me/ip https://icanhazip.com; do
    ip="$(curl -fsS --max-time 10 "$url" 2>/dev/null | tr -d '[:space:]' || true)"
    if is_ipv4 "$ip"; then echo "$ip"; return 0; fi
  done
  return 1
}

detect_private_ip() {
  local ip=""
  if command -v ip >/dev/null 2>&1; then
    ip="$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for (i = 1; i <= NF; i++) if ($i == "src") { print $(i + 1); exit }}' || true)"
  fi
  if ! is_ipv4 "$ip"; then
    ip="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
  fi
  echo "$ip"
}

open_firewall() {
  if [ "$SKIP_FIREWALL" = "1" ]; then
    log "Skipping firewall changes (SKIP_FIREWALL=1)"
    return
  fi
  if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q "Status: active"; then
    log "Opening ports with ufw"
    ufw allow 80/tcp
    ufw allow 443/tcp
    ufw allow 3478
    ufw allow 49160:49999/udp
    return
  fi
  log "Opening ports in iptables (Oracle images block everything except SSH)"
  echo iptables-persistent iptables-persistent/autosave_v4 boolean true | debconf-set-selections
  echo iptables-persistent iptables-persistent/autosave_v6 boolean true | debconf-set-selections
  apt_get install iptables-persistent >/dev/null
  allow() { iptables -C INPUT "$@" -j ACCEPT 2>/dev/null || iptables -I INPUT 1 "$@" -j ACCEPT; }
  allow -p tcp --dport 80
  allow -p tcp --dport 443
  allow -p tcp --dport 3478
  allow -p udp --dport 3478
  allow -p udp --dport 49160:49999
  # Save BEFORE Docker is installed so Docker's own rules are not frozen in.
  netfilter-persistent save >/dev/null
}

ensure_swap() {
  # Small VMs (1 GB, e.g. the AMD micro shape) need swap to build the image.
  local mem_kb
  mem_kb="$(awk '/MemTotal/ {print $2}' /proc/meminfo)"
  if [ "${mem_kb:-0}" -lt 2000000 ] && ! swapon --show | grep -q .; then
    log "Low memory: adding a 2 GB swap file"
    fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
    chmod 600 /swapfile
    mkswap /swapfile >/dev/null
    swapon /swapfile
    grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
  fi
}

ensure_docker() {
  if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
    log "Docker already installed"
  else
    log "Installing Docker (takes a minute)"
    if ! curl -fsSL https://get.docker.com | sh; then
      # get.docker.com also asks for plugins that older releases (e.g. Ubuntu
      # 20.04) do not have; its apt repository is set up by now, so install
      # just what we need from it.
      log "Retrying the Docker install without the optional plugins"
      apt_get update >/dev/null
      apt_get install docker-ce docker-ce-cli containerd.io docker-compose-plugin docker-buildx-plugin
    fi
  fi
  systemctl enable --now docker >/dev/null 2>&1 || true
}

fetch_code() {
  if [ -d "$APP_DIR/.git" ]; then
    log "Updating code in $APP_DIR"
    git -C "$APP_DIR" fetch --depth 1 origin "$BRANCH"
    git -C "$APP_DIR" reset --hard FETCH_HEAD
  else
    log "Downloading code to $APP_DIR"
    git clone --depth 1 --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
  fi
}

env_value() { # env_value FILE KEY -> prints the value or nothing
  if [ -f "$1" ]; then grep -E "^$2=" "$1" | tail -1 | cut -d= -f2- || true; fi
}

write_env() {
  local env_file="$APP_DIR/deploy/.env" turn_secret admin_token
  turn_secret="$(env_value "$env_file" TURN_SECRET)"
  admin_token="$(env_value "$env_file" ADMIN_TOKEN)"
  [ -n "$turn_secret" ] || turn_secret="$(openssl rand -hex 32)"
  [ -n "$admin_token" ] || admin_token="$(openssl rand -hex 32)"
  local keep=""
  for key in CF_TURN_KEY_ID CF_TURN_API_TOKEN TURNSTILE_SECRET TURNSTILE_SITE_KEY GOOGLE_CLIENT_ID OPENAI_API_KEY WEB_DOMAIN; do
    local v
    v="$(env_value "$env_file" "$key")"
    keep+="${key}=${v}"$'\n'
  done
  umask 077
  cat >"$env_file" <<EOF
# Written by deploy/oracle-setup.sh on $(date -u +%Y-%m-%dT%H:%M:%SZ). Re-running keeps the secrets.
VOICE_DOMAIN=${VOICE_DOMAIN}
ALLOWED_ORIGINS=${ALLOWED_ORIGINS}
PUBLIC_IP=${PUBLIC_IP}
RELAY_IP=${RELAY_IP}
TURN_SECRET=${turn_secret}
ADMIN_TOKEN=${admin_token}
${keep}
EOF
  ADMIN_TOKEN_VALUE="$admin_token"
  log "Wrote $env_file"
}

wait_healthy() {
  log "Waiting for the realtime server to become healthy"
  local status
  for _ in $(seq 1 60); do
    status="$(docker inspect -f '{{.State.Health.Status}}' voxly-voice-1 2>/dev/null || echo starting)"
    if [ "$status" = "healthy" ]; then
      log "Realtime server is healthy"
      return 0
    fi
    sleep 5
  done
  docker compose logs --tail 50 voice || true
  die "the realtime server did not become healthy (logs above)"
}

check_https() {
  log "Checking HTTPS (needs ports 80/443 open in the cloud firewall)"
  for _ in $(seq 1 "$HTTPS_CHECKS"); do
    if curl -fsS --max-time 10 --resolve "${VOICE_DOMAIN}:443:127.0.0.1" "https://${VOICE_DOMAIN}/health" >/dev/null 2>&1; then
      HTTPS_OK=1
      log "HTTPS certificate is active"
      return 0
    fi
    sleep 10
  done
  HTTPS_OK=0
  log "HTTPS is not ready yet. Open TCP 80 + 443 in the Oracle security list; Caddy keeps retrying by itself."
}

main() {
  exec </dev/null # never let a sub-command eat the rest of a piped script
  trap 'printf "\n[voxly-setup] ERROR: line %s failed: %s\n" "$LINENO" "$BASH_COMMAND" >&2' ERR
  [ "$(id -u)" -eq 0 ] || die "please run as root (sudo bash)"
  mkdir -p "$(dirname "$LOG_FILE")"
  exec > >(tee -a "$LOG_FILE") 2>&1
  export DEBIAN_FRONTEND=noninteractive

  log "Starting Voxly setup ($(date -u))"
  # shellcheck disable=SC1091
  . /etc/os-release
  if [ "${ID:-}" = "ubuntu" ] && [ "${VERSION_ID%%.*}" -lt 22 ]; then
    log "WARNING: Ubuntu ${VERSION_ID} no longer gets security updates. It works, but Ubuntu 24.04 is recommended."
  fi
  log "Installing basics"
  apt_get update >/dev/null
  apt_get install ca-certificates curl git openssl >/dev/null

  PUBLIC_IP="$(detect_public_ip)" || die "could not detect the public IP (is the VM connected to the internet?)"
  RELAY_IP="$(detect_private_ip)"
  is_ipv4 "${RELAY_IP:-}" || RELAY_IP="$PUBLIC_IP"
  VOICE_DOMAIN="${VOICE_DOMAIN:-${PUBLIC_IP//./-}.sslip.io}"
  log "Public IP: $PUBLIC_IP | private IP: $RELAY_IP | server address: https://$VOICE_DOMAIN"

  open_firewall
  ensure_swap
  ensure_docker
  fetch_code
  write_env

  log "Building and starting the server (first time: a few minutes)"
  cd "$APP_DIR/deploy"
  docker compose up -d --build --remove-orphans
  wait_healthy
  check_https

  umask 077
  cat >"$INFO_FILE" <<EOF
Voxly realtime server
=====================
Server address : https://${VOICE_DOMAIN}
Health check   : https://${VOICE_DOMAIN}/health
Admin token    : ${ADMIN_TOKEN_VALUE}
Config file    : ${APP_DIR}/deploy/.env
Setup log      : ${LOG_FILE}

On Vercel set:  NEXT_PUBLIC_VOICE_SERVER_URL=https://${VOICE_DOMAIN}
Update later :  curl -fsSL https://raw.githubusercontent.com/jatinkatariaaaa/voicechatwebsite/main/deploy/oracle-setup.sh | sudo bash
Logs         :  cd ${APP_DIR}/deploy && sudo docker compose logs -f voice
EOF
  log "DONE"
  echo
  echo "=================================================================="
  echo "  Voxly server is running: https://${VOICE_DOMAIN}"
  [ "${HTTPS_OK:-0}" = "1" ] || echo "  (HTTPS starts once ports 80/443 are open in the Oracle security list)"
  echo "  Put this on Vercel: NEXT_PUBLIC_VOICE_SERVER_URL=https://${VOICE_DOMAIN}"
  echo "  Details saved in ${INFO_FILE}"
  echo "=================================================================="
}

main "$@"
