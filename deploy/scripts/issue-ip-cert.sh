#!/usr/bin/env bash
# 一次性签发 Let's Encrypt IP 证书（HTTP-01 webroot，不停 Traefik）
#
# 2026-12-15 起不再用 standalone、不再停 Traefik（docs/HTTPS-IP-DEPLOY.md「二」）：
# Traefik 自己的证书走 443（tlschallenge），:80 的挑战路径由 jishiben-acme.yml 转给 jishiben-web，
# certbot 把挑战文件写进 deploy/acme-webroot（经 /var/lib/jishiben-acme 的软链接）。
#
# 用法：
#   ./issue-ip-cert.sh                 # staging（默认，先验证流程）
#   ./issue-ip-cert.sh --production    # 正式证书
#   ./issue-ip-cert.sh --production --reset   # 先删掉 staging 的 lineage 再签正式（推荐）
set -euo pipefail

IP="187.127.125.136"
EMAIL="admin@srv1808383.hstgr.cloud"
ACME_ROOT="/var/lib/jishiben-acme"
CHALLENGE_DIR="/opt/jishiben/deploy/acme-webroot"

PROD=0
RESET=0
for a in "$@"; do
  case "$a" in
    --production) PROD=1 ;;
    --reset)      RESET=1 ;;
    *) echo "未知参数: $a" >&2; exit 2 ;;
  esac
done

# certbot 没有 --production 参数：不传 --staging 就是正式 CA
STAGING_FLAG="--staging"
[ "$PROD" = "1" ] && STAGING_FLAG=""

if [ "$RESET" = "1" ]; then
  echo "==> 删除旧 lineage（staging → production 必须清掉旧证书，否则会复用 staging 链）"
  rm -rf "/etc/letsencrypt/live/$IP" "/etc/letsencrypt/archive/$IP" "/etc/letsencrypt/renewal/$IP.conf"
fi

mkdir -p "$ACME_ROOT/.well-known" "$CHALLENGE_DIR"
ln -sfn "$CHALLENGE_DIR" "$ACME_ROOT/.well-known/acme-challenge"

echo "==> 申请证书（$([ $PROD = 1 ] && echo production || echo staging)）"
/snap/bin/certbot certonly --webroot -w "$ACME_ROOT" \
  --ip-address "$IP" \
  --cert-name "$IP" \
  --preferred-profile shortlived \
  $STAGING_FLAG \
  --non-interactive --agree-tos -m "$EMAIL"

echo "==> 结果"
ls -la /etc/letsencrypt/live/ 2>/dev/null || true
