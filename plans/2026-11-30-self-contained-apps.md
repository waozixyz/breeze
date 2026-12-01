# Self-contained Habits and Practices, content outside builds

Owner, 2026-11-30: "narration stuff should be done outside of builds, we
create everything we need and package it; practices go to practices, nothing
related to habits; habits should accept endpoints for breeze to give the
data / account / entity / linking endpoints to practices etc. It must be a
clean communication that works directly, so we can have habits run
standalone." "Generating voice should always be separate scripts, never
related to builds."

## Habits runs standalone

- Habits owns its records (habits, entries, coins, shop, settings) and stores
  them through Kryon document storage in a standalone run.
  It has a normal Kryon `App.Run` entry.
- Habits declares the endpoints Breeze grants when embedding it:
  - records and sync: Breeze saves existing habit records and syncs them with the account;
  - account: who is signed in;
  - Entity: coin and reward events;
  - links: Practices and Diary report a finished day for a linked habit.
- In standalone Habits the top-right profile button opens Entity setup. The
  embedded app uses the supplied Entity endpoint and Breeze's profile controls.
- Habits code lives in `waozixyz/habits`. The nested-app boundary uses its
  `src/host/` service contract. Breeze shares pure schedule, calendar, coin,
  icon and answer rules from the locked Habits package for storage and sync.
- The app bundle contains Habits. The standalone profile adds only its Entity
  dependency through Kryon.

The original host interface used 39 calls for the Habits screens. The
migration stages are listed below.

1. Contract: Habits `src/host/` declares the endpoints: records
   (habits, entries, rewards, wallet), account, Entity events, links
   (practice and diary days), sync. Nothing else crosses.
2. Habits builds its own frames from records: the frame builders move from
   Breeze (`native/`, `habit/`, `src/apps/module_host.zi`) into the package,
   free of Breeze's app state, locale and storage modules.
3. Standalone: a Kryon `App.Run` entry, a record store on Kryon document
   storage, and a native launcher with Entity. Ziran Run remains open. The
   stock extension sends Kryon projects to a sandboxed iframe that denies
   access to IndexedDB and has no native-window action for projects.
4. Breeze embeds Habits as a nested app and grants the endpoints over its
   existing database and sync (user data stays where it is); the old
   39-call interface is removed and `host_api` raised.
5. Habits tests, Android and web builds, Alpha UI checks.

- Remove the bootstrap cleanup for the misplaced Ziran lock once caches from `0c10b263` have turned over.

## Practices goes to the practices repository

- The Practices app (screens, engines, rules, content catalog) lives in
  waozixyz/practices with its media, with nothing about Habits.
- A finished session reaches Habits only through the Habits link endpoint.

## Content is made outside builds

- Voice generation (Ming/Jungle, Lumi guide, practice narration) is separate
  scripts, never part of a build or a build check.
- Generated clips and practice packs are produced once, published, and
  pinned by hash; builds only package the pinned content. A toolchain change
  never changes a pack a build asks the node for.
