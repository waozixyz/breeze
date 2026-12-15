# Breeze notification indicator and tray module

Owner, 2026-12-13: Breeze is missing the notification indicator of the original
Inner Breeze; build it as a proper OS module, then improve the other missing
parts.

## Open

- [ ] **Breeze indicator commit.** Breeze's tray.ts, icon, ten locales and the
  app.tsx hooks work in the current tree (private Xvfb: register, menu,
  hide/show, close to tray, start practice, quit; real Xfce panel shows the
  icon with today's habits). The commit waits for ziran/tray in the next
  package cohort: Breeze's lock now holds a local tray entry, which
  `ziran install` rejects. The Breeze lock also cannot be re-resolved with
  the current links (linked mesh pins unpublished bytes 9c34636c and text
  5f8889f5; published http pins bytes 9cdb6f86).
- [ ] **Desktop notifications** (habit reminders, session complete) through
  org.freedesktop.Notifications.
- [ ] **Remaining legacy parts.** Desktop break reminders (idle time), Photos,
  Leaderboard have no ports yet.
