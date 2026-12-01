#!/bin/sh
set -eu

if [ "$#" -eq 0 ]; then
    echo "usage: sh .github/scripts/github-git-mirrors.sh COMMAND [ARGUMENT]..." >&2
    exit 2
fi

if [ "${GITHUB_SERVER_URL:-}" = "https://github.com" ]; then
    count=${GIT_CONFIG_COUNT:-0}
    case "$count" in
        '' | *[!0-9]*)
            echo "github-git-mirrors: invalid GIT_CONFIG_COUNT: $count" >&2
            exit 2 ;;
    esac
    while [ "${count#0}" != "$count" ]; do count=${count#0}; done
    count=${count:-0}
    for mapping in waozi:waozixyz kryonlabs:kryonlabs ziranlang:ziranlang; do
        gitea=${mapping%%:*}
        github=${mapping#*:}
        for canonical in "https://git.waozi.xyz/$gitea/" "git@git.waozi.xyz:$gitea/"; do
            export "GIT_CONFIG_KEY_$count=url.https://github.com/$github/.insteadOf"
            export "GIT_CONFIG_VALUE_$count=$canonical"
            count=$((count + 1))
        done
    done
    export GIT_CONFIG_COUNT="$count"
fi

exec "$@"
