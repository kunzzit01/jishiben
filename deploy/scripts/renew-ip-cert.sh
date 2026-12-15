#!/usr/bin/env bash
# Let's Encrypt IP 证书自动续期（160 小时有效期），由 jishiben-cert-renew.timer 每 6 小时跑一次。
#
# 2026-12-15 起不再停 Traefik（docs/HTTPS-IP-DEPLOY.md「二」）：
#   以前用 certbot standalone，要停 Traefik 让出 :80。Traefik 一停，服务器上所有网站（kunzzgroup.com、
#   chat.kunzzgroup.com 等）都断；12-15 那次 :80 还被占着，续期失败，Traefik 停了整整 5 分钟。
#   现在 Traefik 自己的证书改走 443（tlschallenge），:80 的挑战路径空出来了，
#   jishiben-acme.yml 把 http://<IP>/.well-known/acme-challenge/ 转给 jishiben-web，
#   certbot 用 webroot 把挑战文件写进 deploy/acme-webroot 就行，Traefik 全程不动。
#
# 逻辑：
#   1. certbot renew（webroot）：没到续期时间 certbot 自己跳过，到了就续。不碰 Traefik，所以每 6 小时跑也没关系
#   2. 新证书和 Traefik 用的那份不一样时，复制过去并 touch 动态配置，Traefik 自动重载（不重启）
set -euo pipefail

IP="187.127.125.136"
VOL="/var/lib/docker/volumes/traefik_traefik-letsencrypt/_data/jishiben"
DYN="/docker/traefik/dynamic/jishiben-tls.yml"
LOG="/var/log/jishiben-cert-renew.log"
# certbot 的 webroot：它把挑战文件写到 <webroot>/.well-known/acme-challenge/<token>。
# jishiben-web 挂的是 deploy/acme-webroot → .well-known/acme-challenge，所以这里用一个软链接对上
ACME_ROOT="/var/lib/jishiben-acme"
CHALLENGE_DIR="/opt/jishiben/deploy/acme-webroot"

exec >>"$LOG" 2>&1
echo "[$(date -Is)] ==== renew start ===="

mkdir -p "$ACME_ROOT/.well-known" "$CHALLENGE_DIR"
ln -sfn "$CHALLENGE_DIR" "$ACME_ROOT/.well-known/acme-challenge"

if [ -f "$VOL/fullchain.pem" ]; then
  echo "[$(date -Is)] current cert expires: $(openssl x509 -enddate -noout -in "$VOL/fullchain.pem" | cut -d= -f2)"
fi

# ---- 1. 续期（不到时间 certbot 自己跳过）----
/snap/bin/certbot renew --cert-name "$IP" --webroot -w "$ACME_ROOT" --non-interactive --quiet

# ---- 2. 有新证书才交给 Traefik ----
LIVE="/etc/letsencrypt/live/$IP"
if [ -f "$VOL/fullchain.pem" ] && cmp -s "$LIVE/fullchain.pem" "$VOL/fullchain.pem"; then
  echo "[$(date -Is)] ==== renew skip (no new cert) ===="
  exit 0
fi

mkdir -p "$VOL"
cp -f "$LIVE/fullchain.pem" "$VOL/fullchain.pem"
cp -f "$LIVE/privkey.pem"   "$VOL/privkey.pem"
chmod 644 "$VOL/fullchain.pem"
chmod 600 "$VOL/privkey.pem"
touch "$DYN"

echo "[$(date -Is)] new expires: $(openssl x509 -enddate -noout -in "$VOL/fullchain.pem" 2>/dev/null)"
echo "[$(date -Is)] ==== renew done ===="
