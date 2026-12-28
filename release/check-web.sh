#!/bin/bash
# Test the actual ZIP from this build. Never open a persistent browser profile.
set -euo pipefail
BREEZE_BACKUP_PACKAGE=$(realpath "${1:?Expected the path to inbe-web.zip}")
export BREEZE_BACKUP_PACKAGE
cd "$(dirname "$0")/.."
test -s "$BREEZE_BACKUP_PACKAGE"
if [[ ${GITHUB_ACTIONS:-} != true || ${RUNNER_ENVIRONMENT:-} != github-hosted ]]; then
    exec ../../ziran/ziran/tools/private-app node tests/backup-browser.mjs firefox --music
fi

# GitHub's disposable Linux VM has its own kernel. Run the browser as the
# unprivileged runner with a clean environment, private X server and loopback only.
profile=$(mktemp -d)
trap 'rm -rf -- "$profile"' EXIT
mkdir -m 700 "$profile"/{home,data,config,cache,run,state,files}
sudo unshare --net sh -ec 'ip link set lo up; exec "$@"' sh \
    setpriv --reuid="$(id -u)" --regid="$(id -g)" --init-groups --no-new-privs \
    env -i PATH="$PATH" LANG=C.UTF-8 HOME="$profile/home" XDG_DATA_HOME="$profile/data" \
    XDG_CONFIG_HOME="$profile/config" XDG_CACHE_HOME="$profile/cache" XDG_RUNTIME_DIR="$profile/run" \
    XDG_STATE_HOME="$profile/state" ZX_NAMESPACE_ROOT="$profile/files" HARMONY_DESKTOP_RECOVERY=0 \
    PLAYWRIGHT_BROWSERS_PATH="$PLAYWRIGHT_BROWSERS_PATH" BREEZE_BACKUP_PACKAGE="$BREEZE_BACKUP_PACKAGE" \
    ZIRAN_ROOT="$PWD/../../ziran/ziran" ../../ziran/ziran/tools/private-display node tests/backup-browser.mjs firefox --music
