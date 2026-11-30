# Self-contained Habits and Practices, content outside builds

Owner, 2026-11-30: "narration stuff should be done outside of builds, we
create everything we need and package it; practices go to practices, nothing
related to habits; habits should accept endpoints for breeze to give the
data / account / entity / linking endpoints to practices etc. It must be a
clean communication that works directly, so we can have habits run
standalone." "Generating voice should always be separate scripts, never
related to builds."

## Habits runs standalone

- Habits owns its records (habits, entries, sessions, coins, shop, settings)
  and stores them through `std/guest_files`, which every ZX runner provides.
  It has a normal entry, so Ziran Run in VS Code runs it like any project.
- Breeze stops serving Habits its data. Habits declares endpoints that a
  host may provide; Breeze provides them, a standalone run does not:
  - data/sync: Breeze syncs Habits' records with the account;
  - account: who is signed in;
  - Entity: coin and reward events;
  - links: Practices and Diary report a finished day for a linked habit.
- Habits code never imports Breeze modules. Breeze imports only the
  endpoint contract from `apps/habits/src/host/`.
- Building Habits is one bundle of `apps/habits`; it runs no Practices,
  narration or Entity steps.

Today Breeze computes every Habits screen (38 of its 39 calls are list,
day, entry, editor, statistics and shop frames built from Breeze's database
and app state). Stages:

1. Contract: `apps/habits/src/host/` declares the endpoints: records
   (habits, entries, rewards, wallet), account, Entity events, links
   (practice and diary days), sync. Nothing else crosses.
2. Habits builds its own frames from records: the frame builders move from
   Breeze (`native/`, `habit/`, `src/apps/module_host.zi`) into the package,
   free of Breeze's app state, locale and storage modules.
3. Standalone: a Kryon `App.Run` entry and a record store on Kryon document
   storage; Ziran Run starts Habits on its own.
4. Breeze embeds Habits as a nested app and grants the endpoints over its
   existing database and sync (user data stays where it is); the old
   39-call interface is removed and `host_api` raised.
5. Habits tests, Android and web builds, Alpha UI checks.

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
