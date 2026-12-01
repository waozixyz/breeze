# Radio

## [Unreleased]

- Ship the cabinet artwork as WebP.
- Build the radio package with Ziran 0.10.5.
- Organize app sources under `src/` with a clear `main.zi` program entry.

- Port the radio cabinet view to the authored TSX rendering, split into
  radio_model (state, audio and saved preferences) and radio_view; no
  user-visible change.

## [1.0.6] - 2026-11-17

- Rebuilt on Apps with the Python 3.10 packaging fix; no user-visible change.

## [1.0.5] - 2026-11-16

- Download and open on the current Inner Breeze.
- Replace the form controls with one tactile radio: separate power, volume and tuning,
  three station keys, an illuminated dial and an in-radio status display.

## [1.0.4] - 2026-10-29

- Download on Inner Breeze 2.1.61, which runs apps in a smaller format.

## [1.0.3] - 2026-10-24

- Download on the current Inner Breeze, which only runs the new app format.

## [1.0.2] - 2026-10-22

- Give Radio its own icon in Apps and the sidebar.

## [1.0.1] - 2026-10-21

- Give each achievement its own meaningful icon.

## [1.0.0] - 2026-10-18

- Listen to Ambient Sleeping Pill, a.m. ambient and Ambient Modern inside
  Inner Breeze, with a station selector, play/stop and volume controls.
- Keep listening while using other Inner Breeze apps or running Android in
  the background. Radio reconnects after interrupted connections.
- Remember the selected station and volume without starting automatically.
