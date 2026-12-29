#!/bin/bash
# ./build.sh              app for one watch, bin/lognicheck.prg (server address and key are entered on the phone)
# ./build.sh beta|store   .iq package for the Connect IQ Store, the beta has its own app ID
# ./build.sh sim|test     simulator version (uses tools/server.mjs) or the unit tests
# MODEL=venu3 ./build.sh sim   another watch than the Forerunner 955
# GARMIN_KEY must point to your Connect IQ developer key (.der).
set -euo pipefail
cd "$(dirname "$0")"
if [ -d /opt/homebrew/opt/openjdk ]; then
  export JAVA_HOME=/opt/homebrew/opt/openjdk PATH="/opt/homebrew/opt/openjdk/bin:$PATH"
fi
SDK="${CIQ_SDK:-$(cat "$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg")}"
KEY="${GARMIN_KEY:?Set GARMIN_KEY to the path of your developer key}"
# The app shows its version, so the manifests and AppVersion must match.
VERSION=$(sed -n 's/.*id="AppVersion"[^>]*>\([^<]*\)<.*/\1/p' resources/strings/strings.xml)
for m in manifest*.xml; do
  grep -q "type=\"watch-app\" version=\"$VERSION\"" "$m" || { echo "$m has a different version than AppVersion $VERSION" >&2; exit 1; }
done
mkdir -p bin bin/sim bin/test
case "${1:-}" in
  sim)   ARGS=(-f sim.jungle -o bin/sim/lognicheck-sim.prg) ;;
  test)  ARGS=(-f sim.jungle -o bin/test/lognicheck-test.prg -t) ;;
  beta)  ARGS=(-f beta.jungle -o bin/lognicheck-beta.iq -e -r) ;;
  store) ARGS=(-f monkey.jungle -o bin/lognicheck.iq -e -r) ;;
  "")    ARGS=(-f monkey.jungle -o bin/lognicheck.prg -r) ;;
  *) echo "Unknown option: $1" >&2; exit 1 ;;
esac
DEVICE=(-d "${MODEL:-fr955}")
case "${1:-}" in beta|store) DEVICE=() ;; esac
"${SDK%/}/bin/monkeyc" ${DEVICE[@]+"${DEVICE[@]}"} -w -l 2 -y "$KEY" "${ARGS[@]}"
