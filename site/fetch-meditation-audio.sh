#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

# Pages needs the three meditation tracks. The published app bundle already
# contains its own assets, so no native or design LFS objects are needed here.
revision=$(git rev-parse --verify HEAD)
tree=$(git ls-tree -r "$revision" -- unpackaged_assets/audio)
pointers=$(printf '%s\n' "$tree" | grep '\.ogg$')
case ${1:-fetch} in
    key)
        printf '%s\n' "$pointers" | sha256sum | cut -d ' ' -f 1
        exit
        ;;
    fetch) ;;
    *) exit 2 ;;
esac

cache=build/site-lfs

hydrate_audio() (
    audio=$1
    test -f "$audio" && test ! -L "$audio"
    pointer=$(mktemp)
    temporary=
    trap 'rm -f "$pointer" ${temporary:+"$temporary"}' EXIT
    git show "$revision:$audio" > "$pointer"
    git lfs pointer --check --strict --file="$pointer"
    oid=$(sed -n 's/^oid sha256://p' "$pointer")
    size=$(sed -n 's/^size //p' "$pointer")

    verify_audio() {
        if [ "$(wc -c < "$1")" -eq "$size" ] &&
            printf '%s  %s\n' "$oid" "$1" | sha256sum --check --status &&
            [ "$(head -c 4 "$1")" = OggS ]; then
            return 0
        fi
        printf 'LFS object for %s failed size, SHA-256 or Ogg validation: %s\n' "$audio" "$1" >&2
        return 1
    }

    if [ "$(head -c 4 "$audio")" = OggS ]; then
        verify_audio "$audio"
        exit
    fi
    cmp -s "$pointer" "$audio"
    object="$cache/$oid"
    test ! -L "$object"
    if [ ! -e "$object" ]; then
        if [ "${AUDIO_CACHE_HIT:-}" = true ]; then
            printf 'Exact meditation audio cache is missing %s for %s\n' "$oid" "$audio" >&2
            exit 1
        fi
        temporary=$(mktemp "$cache/download.XXXXXX")
        curl -fsSL --max-time 120 --retry 2 \
            "https://git.waozi.xyz/waozi/breeze.git/info/lfs/objects/$oid" -o "$temporary"
        verify_audio "$temporary"
        mv -f "$temporary" "$object"
        source='Gitea LFS'
    else
        test -f "$object"
        verify_audio "$object"
        source='the exact LFS cache'
    fi
    temporary=$(mktemp "$audio.XXXXXX")
    install -m644 "$object" "$temporary"
    mv -f "$temporary" "$audio"
    printf 'Verified %s from %s\n' "$audio" "$source"
)

mkdir -p "$cache"
printf '%s\n' "$pointers" | cut -f 2- | while IFS= read -r audio; do
    hydrate_audio "$audio"
done
