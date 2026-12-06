#!/usr/bin/env bash
# Eenmalig: een Apple Distribution-certificaat voor GitHub Actions, en de vijf
# secrets van .github/workflows/ios-release.yml in elke opgegeven repo.
#
#   scripts/ios-release/setup.sh <AuthKey_XXXX.p8> <key-id> <issuer-id> <owner/repo>...
#
# Bijvoorbeeld, voor beide apps met één certificaat:
#
#   scripts/ios-release/setup.sh ~/Downloads/AuthKey_ABC123.p8 ABC123 69a6de8e-... \
#     VTKLeuven/vtk-app d1ff1cult0/schuss-elo
#
# Heb je al een certificaat van een vorige keer (in ~/.config/vtk-ios-release),
# dan maakt het geen nieuw: Apple laat er maar een paar per team toe. Zie README.md.
set -euo pipefail

if [ "$#" -lt 4 ]; then
  sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'
  exit 2
fi

P8="$1"; KEY_ID="$2"; ISSUER="$3"; shift 3
HERE="$(cd "$(dirname "$0")" && pwd)"
STORE="${VTK_IOS_RELEASE_DIR:-$HOME/.config/vtk-ios-release}"
mkdir -p "$STORE"
chmod 700 "$STORE"

export ASC_KEY_ID="$KEY_ID" ASC_ISSUER_ID="$ISSUER"
ASC_KEY_P8="$(cat "$P8")"
export ASC_KEY_P8

if [ ! -f "$STORE/dist.p12" ]; then
  echo "Nieuw Apple Distribution-certificaat maken..."
  openssl genrsa -out "$STORE/dist.key" 2048 2>/dev/null
  node "$HERE/asc.mjs" create-cert "$STORE/dist.key" "$STORE/dist.cer"
  openssl x509 -inform DER -in "$STORE/dist.cer" -out "$STORE/dist.pem"
  openssl rand -hex 24 > "$STORE/dist.p12.password"
  # Oude algoritmes: de keychain van macOS leest de nieuwe standaard van OpenSSL 3 niet.
  LEGACY=""
  if openssl pkcs12 -help 2>&1 | grep -q -- '-legacy'; then LEGACY="-legacy"; fi
  openssl pkcs12 -export $LEGACY -inkey "$STORE/dist.key" -in "$STORE/dist.pem" \
    -name "Apple Distribution" -out "$STORE/dist.p12" -passout "file:$STORE/dist.p12.password"
  chmod 600 "$STORE"/*
else
  echo "Bestaand certificaat uit $STORE wordt hergebruikt."
fi

P12_BASE64="$(base64 < "$STORE/dist.p12" | tr -d '\n')"
P12_PASSWORD="$(cat "$STORE/dist.p12.password")"

for REPO in "$@"; do
  echo "Secrets zetten in $REPO..."
  printf '%s' "$KEY_ID" | gh secret set ASC_KEY_ID -R "$REPO"
  printf '%s' "$ISSUER" | gh secret set ASC_ISSUER_ID -R "$REPO"
  gh secret set ASC_KEY_P8 -R "$REPO" < "$P8"
  printf '%s' "$P12_BASE64" | gh secret set IOS_DIST_P12_BASE64 -R "$REPO"
  printf '%s' "$P12_PASSWORD" | gh secret set IOS_DIST_P12_PASSWORD -R "$REPO"
done

echo "Klaar. Het certificaat en zijn wachtwoord staan in $STORE; bewaar ze in de wachtwoordkluis van IT."
