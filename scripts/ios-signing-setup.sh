#!/usr/bin/env bash
# One-time iOS signing setup without a Mac. Runs anywhere with openssl (Linux, WSL, Git Bash, or ask Claude to run it).
#
#   1) scripts/ios-signing-setup.sh csr
#        makes signing/dist.key (keep private) and signing/dist.csr (upload to Apple)
#   2) at developer.apple.com → Certificates → + → "Apple Distribution", upload signing/dist.csr,
#      download distribution.cer
#   3) scripts/ios-signing-setup.sh p12 path/to/distribution.cer
#        makes signing/dist.p12 and prints the values for the GitHub secrets
#   4) scripts/ios-signing-setup.sh b64 path/to/file   (for the .mobileprovision and the AuthKey .p8)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p signing

case "${1:-}" in
  csr)
    [ -f signing/dist.key ] && { echo "signing/dist.key already exists; not overwriting."; exit 1; }
    openssl genrsa -out signing/dist.key 2048
    openssl req -new -key signing/dist.key -out signing/dist.csr -subj "/CN=Linguistica Distribution/C=SG"
    echo "Upload signing/dist.csr at developer.apple.com (Certificates → + → Apple Distribution)."
    ;;
  p12)
    CER="${2:?path to distribution.cer}"
    openssl x509 -inform DER -in "$CER" -out signing/dist.pem 2>/dev/null || cp "$CER" signing/dist.pem
    PASS="$(openssl rand -hex 12)"
    # SHA1/3DES keeps the .p12 readable by macOS's keychain tools on the GitHub Mac.
    openssl pkcs12 -export -inkey signing/dist.key -in signing/dist.pem -out signing/dist.p12 \
      -passout "pass:$PASS" -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1 -name "Apple Distribution"
    echo
    echo "IOS_DIST_CERT_PASSWORD = $PASS"
    echo "IOS_DIST_CERT_P12_B64  = (saved to signing/dist.p12.b64)"
    base64 -w0 signing/dist.p12 > signing/dist.p12.b64 2>/dev/null || base64 signing/dist.p12 | tr -d '\n' > signing/dist.p12.b64
    ;;
  b64)
    F="${2:?file}"; OUT="signing/$(basename "$F").b64"
    base64 -w0 "$F" > "$OUT" 2>/dev/null || base64 "$F" | tr -d '\n' > "$OUT"
    echo "Saved $OUT, paste its contents as the secret."
    ;;
  *) sed -n '2,13p' "$0"; exit 1 ;;
esac
