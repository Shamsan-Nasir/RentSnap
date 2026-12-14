#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
require_live
[[ $# == 2 && "$1" == --approved-ingress ]] || die "Usage: setup-ssl.sh --approved-ingress VERIFIED_PUBLIC_IPV4 (administrator approval required)"
expected="$2"
python3 - "$expected" <<'PY'
import ipaddress,sys
try: ip=ipaddress.IPv4Address(sys.argv[1])
except ValueError: sys.exit("Invalid approved public IPv4")
if not ip.is_global: sys.exit("Approved ingress must be a publicly routable IPv4")
PY
resolved="$(getent ahostsv4 "$DOMAIN" | awk '{print $1}' | sort -u)"
[[ "$resolved" == "$expected" ]] || die "DNS A record differs from approved ingress; stop and coordinate with admin"
sudo nginx -t
# Admin must verify public HTTP ingress/AAAA records and absence of duplicate vhosts.
sudo certbot --nginx --cert-name "$DOMAIN" -d "$DOMAIN" --redirect
sudo nginx -t
sudo systemctl reload nginx
log "HTTPS configured. Verify public certificate and run: sudo certbot renew --dry-run --cert-name $DOMAIN"
