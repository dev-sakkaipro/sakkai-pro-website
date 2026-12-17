#!/usr/bin/env bash
# Sets up Sakkai Pro on a fresh Ubuntu 22.04 or 24.04 server: Node.js 24, the shop as a system service,
# Caddy for automatic HTTPS, a firewall and a nightly backup.
#
#   sudo git clone https://github.com/dev-sakkaipro/sakkai-pro-website.git /opt/sakkai-pro
#   sudo bash /opt/sakkai-pro/deploy/install.sh sakkaipro.com
#
# Safe to run again (after changing the domain or updating these files): it never touches the shop's data,
# and keeps an existing /etc/sakkai-pro/env apart from STORE_URL.
set -euo pipefail

DOMAIN="${1:-}"
DOMAIN="${DOMAIN,,}"; DOMAIN="${DOMAIN#http://}"; DOMAIN="${DOMAIN#https://}"; DOMAIN="${DOMAIN%%/*}"; DOMAIN="${DOMAIN#www.}"
APP_DIR="$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)"
ENV_FILE=/etc/sakkai-pro/env
DATA_DIR=/var/lib/sakkai-pro
BACKUP_DIR=/var/backups/sakkai-pro
NODE_MAJOR=24

say(){ printf '\n\033[1m== %s\033[0m\n' "$*"; }
warn(){ printf '\033[33mPerhatian: %s\033[0m\n' "$*"; }
die(){ printf '\n\033[31mGagal: %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "jalankan dengan sudo: sudo bash $0 <domain>"
[[ "$DOMAIN" =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || die "tulis domainnya, contoh: sudo bash $0 sakkaipro.com"
case "$APP_DIR" in /home/*|/root/*) die "folder toko ada di $APP_DIR. Clone ulang ke /opt/sakkai-pro, karena layanan toko tidak boleh membaca /home atau /root.";; esac
[ -f "$APP_DIR/server.js" ] || die "server.js tidak ditemukan di $APP_DIR"
. /etc/os-release
case "${ID:-}" in ubuntu|debian) ;; *) die "skrip ini untuk Ubuntu 22.04 atau 24.04 (terdeteksi: ${PRETTY_NAME:-tidak diketahui})";; esac

say "1/8 Paket dasar"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q ca-certificates curl git tar xz-utils gnupg ufw unattended-upgrades

say "2/8 Node.js $NODE_MAJOR"
case "$(uname -m)" in x86_64) ARCH=x64;; aarch64|arm64) ARCH=arm64;; *) die "prosesor $(uname -m) belum didukung";; esac
BASE="https://nodejs.org/dist/latest-v$NODE_MAJOR.x"
SUMS="$(curl -fsSL "$BASE/SHASUMS256.txt")"
TARBALL="$(printf '%s\n' "$SUMS" | awk -v s="-linux-$ARCH.tar.xz" 'substr($2,length($2)-length(s)+1)==s{print $2;exit}')"
[ -n "$TARBALL" ] || die "Node.js $NODE_MAJOR untuk linux-$ARCH tidak ditemukan di nodejs.org"
VERSION="${TARBALL%-linux-*}"
if [ "$(/usr/local/bin/node --version 2>/dev/null || true)" != "${VERSION#node-}" ]; then
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  curl -fsSL "$BASE/$TARBALL" -o "$TMP/$TARBALL"
  # Only a download whose checksum matches nodejs.org's list is installed.
  (cd "$TMP" && printf '%s\n' "$SUMS" | grep -F "  $TARBALL" | sha256sum -c --quiet -)
  mkdir -p /usr/local/lib/nodejs
  tar -xJf "$TMP/$TARBALL" -C /usr/local/lib/nodejs --no-same-owner
  ln -sfn "/usr/local/lib/nodejs/${TARBALL%.tar.xz}" /usr/local/lib/nodejs/current
  for bin in node npm npx; do ln -sfn "/usr/local/lib/nodejs/current/bin/$bin" "/usr/local/bin/$bin"; done
fi
echo "Node.js $(/usr/local/bin/node --version)"

say "3/8 Caddy (HTTPS otomatis)"
if ! command -v caddy >/dev/null; then
  # Caddy's own package repository, as in https://caddyserver.com/docs/install
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt -o /etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q
  apt-get install -y -q caddy
fi
caddy version

say "4/8 Pengguna dan folder"
id sakkai >/dev/null 2>&1 || useradd --system --home-dir "$DATA_DIR" --no-create-home --shell /usr/sbin/nologin sakkai
install -d -m 700 -o sakkai -g sakkai "$DATA_DIR" "$BACKUP_DIR"
install -d -m 700 /etc/sakkai-pro
# The shop's user can read the code but not change it.
chown -R root:root "$APP_DIR"
chmod -R u+rwX,go+rX,go-w "$APP_DIR"
chmod 755 "$APP_DIR/deploy/sakkai"

say "5/8 Pengaturan server ($ENV_FILE)"
if [ ! -f "$ENV_FILE" ]; then
  install -m 600 /dev/null "$ENV_FILE"
  cat >> "$ENV_FILE" <<EOF
# Settings of the Sakkai Pro service. After a change: sudo sakkai restart
# Midtrans, Biteship and Gmail keys are not kept here: enter them in Admin > Integrasi.
HOST=127.0.0.1
PORT=3000
DATA_DIR=$DATA_DIR
STORE_URL=https://$DOMAIN
SECURE_COOKIE=1
TRUST_PROXY=1
# 0 keeps the shop out of Google. Switch with: sudo sakkai google on
INDEXING=0
SAKKAI_SKIP_ENV=1
BACKUP_DIR=$BACKUP_DIR
BACKUP_KEEP=14
EOF
else
  sed -i "s|^STORE_URL=.*|STORE_URL=https://$DOMAIN|" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
fi

say "6/8 Layanan toko dan backup harian"
for unit in sakkai-pro.service sakkai-backup.service sakkai-backup.timer; do
  sed "s|@APP_DIR@|$APP_DIR|g" "$APP_DIR/deploy/$unit" > "/etc/systemd/system/$unit"
done
ln -sfn "$APP_DIR/deploy/sakkai" /usr/local/bin/sakkai
systemctl daemon-reload
PASSWORD=""
if [ ! -f "$DATA_DIR/shop.sqlite" ]; then
  # First start: create the database and a random admin password, shown once at the end.
  # shellcheck source=/dev/null
  OUT="$(cd "$APP_DIR" && set -a && . "$ENV_FILE" && set +a && runuser -u sakkai -- /usr/local/bin/node "$APP_DIR/server.js" reset)"
  PASSWORD="$(printf '%s\n' "$OUT" | sed -n 's/^Admin password (save now): //p')"
fi
systemctl enable sakkai-pro.service sakkai-backup.timer >/dev/null
systemctl restart sakkai-pro.service
systemctl start sakkai-backup.timer
for _ in $(seq 1 15); do curl -fs -o /dev/null http://127.0.0.1:3000/robots.txt && break; sleep 1; done
curl -fsS -o /dev/null http://127.0.0.1:3000/robots.txt || { journalctl -u sakkai-pro -n 30 --no-pager; die "toko tidak mau jalan, lihat catatan di atas"; }
echo "Toko berjalan di 127.0.0.1:3000"

say "7/8 HTTPS untuk $DOMAIN dan www.$DOMAIN"
install -d -m 755 /etc/caddy
[ -f /etc/caddy/Caddyfile.asli ] || cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.asli 2>/dev/null || true
sed "s|@DOMAIN@|$DOMAIN|g" "$APP_DIR/deploy/Caddyfile" > /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || { caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile; die "Caddyfile tidak valid"; }
systemctl enable caddy >/dev/null 2>&1 || true
systemctl reload caddy 2>/dev/null || systemctl restart caddy

say "8/8 Firewall (hanya SSH, HTTP dan HTTPS yang dibuka)"
SSH_PORTS="$(sshd -T 2>/dev/null | awk '$1=="port"{print $2}')"
for port in ${SSH_PORTS:-22}; do ufw allow "$port/tcp" >/dev/null; done
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw allow 443/udp >/dev/null
ufw --force enable >/dev/null
ufw status | sed -n '1,12p'

DNS_IP="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk 'NR==1{print $1}' || true)"
MY_IPS=" $(hostname -I 2>/dev/null) "
say "Selesai"
if [ -z "$DNS_IP" ]; then
  warn "$DOMAIN belum mengarah ke mana pun. Isi A record $DOMAIN dan www ke IP server ini. HTTPS aktif sendiri beberapa menit setelahnya."
elif [[ "$MY_IPS" != *" $DNS_IP "* ]]; then
  warn "$DOMAIN mengarah ke $DNS_IP, sedangkan IP server ini: ${MY_IPS# }. Kalau beda, ubah A record ke IP server ini."
fi
cat <<EOF

  Toko : https://$DOMAIN
  Admin: https://$DOMAIN/admin  (login: admin)
EOF
if [ -n "$PASSWORD" ]; then
  printf '\n  \033[1mPassword admin: %s\033[0m\n  Simpan sekarang di password manager. Password ini hanya muncul sekali.\n  Lupa? Buat yang baru dengan: sudo sakkai password\n' "$PASSWORD"
fi
cat <<EOF

  Langkah berikutnya:
  1. Buka https://$DOMAIN/admin dan login.
  2. Aktifkan login 2 langkah: sudo sakkai 2fa
  3. Isi kunci Produksi di Admin > Integrasi (bukan di server ini).
  Perintah lain: sudo sakkai help
EOF
