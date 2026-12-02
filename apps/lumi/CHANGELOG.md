# Changelog

## [1.5.30] - 2026-11-28

- Maintenance release for Inner Breeze 2.1.64.

## [Unreleased]

- Organize app sources under `src/` with a clear `main.zi` program entry.

- Rebuild the chat, command menu and agreement views with Kryon’s TSX components, keeping chat text compatible with the current toolchain.
- Build Lumi with Ziran 0.10.5.

- Answer simple conversation locally without spending AI tokens; notify about replies you have not seen.

- Return Lumi's answer to the private Telegram message that requested it.

- Send private developer turns from the owner's Android debug build.
- Lumi faces the conversation.
- Review complete feedback from the referenced list before one Send or Cancel choice; retries keep the same proposal.

## [1.5.29] - 2026-11-05

- Keep chat ready while replies arrive, show Send and Cancel for developer reports, and retain the cursor when correcting text.

## [1.5.28] - 2026-11-02

- Maintenance release for Inner Breeze 2.1.62.

## [1.5.27] - 2026-10-29

- Maintenance release for Inner Breeze 2.1.61.

## [1.5.26] - 2026-10-29

- Maintenance release for Inner Breeze 2.1.60.

## [1.5.25] - 2026-10-28

- Maintenance release for Inner Breeze 2.1.59.

## [1.5.24] - 2026-10-28

- Maintenance release for Inner Breeze 2.1.58.

## [1.5.23] - 2026-10-28

- Maintenance release for Inner Breeze 2.1.56.

## [1.5.22] - 2026-10-27

- Maintenance release for Inner Breeze 2.1.55.

## [1.5.21] - 2026-10-27

- Maintenance release for Inner Breeze 2.1.54.

## [1.5.20] - 2026-10-27

- Maintenance release for Inner Breeze 2.1.53.

## [1.5.19] - 2026-10-27

- Maintenance release for Inner Breeze 2.1.52.

## [1.5.18] - 2026-10-26

- Maintenance release for Inner Breeze 2.1.51.

## [1.5.17] - 2026-10-26

- Maintenance release for Inner Breeze 2.1.50.

## [1.5.16] - 2026-10-25

- Maintenance release for Inner Breeze 2.1.49.

## [1.5.15] - 2026-10-25

- Maintenance release for Inner Breeze 2.1.48.

## [1.5.14] - 2026-10-25

- Maintenance release for Inner Breeze 2.1.47.

## [1.5.13] - 2026-10-24

- Maintenance release for Inner Breeze 2.1.46.

## [1.5.12] - 2026-10-24

- Lumi types with the same loading dots every app shows.

## [1.5.11] - 2026-10-23

- Maintenance release for Inner Breeze 2.1.45.

## [1.5.10] - 2026-10-23

- Maintenance release for Inner Breeze 2.1.44.

## [1.5.9] - 2026-10-23

- Maintenance release for Inner Breeze 2.1.43.

## [1.5.8] - 2026-10-22

- Maintenance release for Inner Breeze 2.1.42.

## [1.5.7] - 2026-10-22

- Maintenance release for Inner Breeze 2.1.41.

## [1.5.6] - 2026-10-22

- Maintenance release for Inner Breeze 2.1.40.

## [1.5.5] - 2026-10-22

- Maintenance release for Inner Breeze 2.1.39.

## [1.5.4] - 2026-10-21

- Set a habit's counting target to 0 and show its recorded progress correctly.
- Give each achievement its own meaningful icon.
- Maintenance release for Inner Breeze 2.1.38.

## [1.5.3] - 2026-10-20

- Maintenance release for Inner Breeze 2.1.37.

## [1.5.2] - 2026-10-18

- Receive Inner Breeze changelog highlights in chat after an update, once
  per version, with a link to the full notes.
- Show developer replies as replies from the developer, quoting the
  feedback they answer.
- Open web links by tapping them in a message's words, shown in the
  theme's link color.
- Right-click a message to copy it.
- The chat stays smooth while a practice runs in its small window.
- Requires Inner Breeze 2.1.36 or later.
- Maintenance release for Inner Breeze 2.1.36.

## [1.5.1] - 2026-10-17

- Maintenance release for Inner Breeze 2.1.35.

## [1.5.0] - 2026-10-15
### Added
- Lumi asks before starting a practice that isn't on your device: download it, or unlock it with Dew when it's paid. Yes opens Manage practices at that practice.
- “Start Tai Chi” starts the Tai Chi practice.
### Changed
- Lumi's guide voice downloads in the app's language instead of coming with Lumi.
### Removed
- Donation links and the /donate command. Dew is how you pay in Inner Breeze.

## [1.4.0] - 2026-10-13
### Added
- Lumi understands habit requests on your device, in every app language: add, rename, pause, resume or delete a habit, set its days and reminder, count it or measure it from start to end, and give it questions with what a good answer is. For example “add a habit push ups every day at 8”, “jumping rope should ask how many I did, higher is better” or “my eating window is good at most 8 hours”. Lumi asks before it deletes a habit.
- A title bar with a connection button that switches Lumi between offline and online, and a wrench that opens Lumi's settings; Back returns to the chat. Lumi starts offline and goes online only after you agree to its online terms, which say what is sent, where it goes and what is kept. Until you answer, Lumi shows them when you open it, once each time Inner Breeze starts.
- Lumi's settings: read or withdraw the online terms, and use your own OpenAI-compatible AI provider with its address, key and model instead of Inner Breeze's server.
- Tap Lumi beside her message and she swirls around, just for fun.
### Changed
- Offline, Lumi sends nothing: no AI requests, no feedback delivery and no Telegram messages until you switch it online.
- Lumi answers a request it understood but couldn't carry out itself, such as a name that matches several items, instead of asking the AI.
- Diary spelling checks and automatic habit icons follow the same switch and terms. Until then the diary offers no spelling corrections, and habits show their practice's icon or their first letter.
- Requires Inner Breeze 2.1.33 or later.

## [1.3.9] - 2026-10-11
### Fixed
- Scrolling the command list keeps the keyboard open.
### Changed
- Scrollbars use your theme's colours and show how much of the chat is in view.

## [1.3.8] - 2026-10-11
### Added
- Select messages like in Telegram: hold a message to select it, then tap or drag across others; dragging to the top or bottom of the chat scrolls it, through older messages too. Checkmarks show what is selected, and a bar over the top of the chat shows how many, with copy and delete.
### Changed
- Lumi's typing dots appear after a short pause, as a person reads before typing.
- Feedback shows only its card with Yes and No, without a second copy of the question.

## [1.3.7] - 2026-10-11
### Changed
- Like Telegram, the chat shows your newest messages and loads older ones as you scroll up, right away while the newest do not fill the screen.

## [1.3.6] - 2026-10-10
### Added
- While Lumi is answering, three dots show in its bubble where the answer will appear.

## [1.3.5] - 2026-10-10

- Requires Inner Breeze 2.1.28 or later.

## [1.3.4] - 2026-10-10
### Added
- Tap the / button or type / to see Lumi's commands, as in Telegram. The list narrows as you type; tap a command or press Enter to use it, and commands that need text wait for it in the message box.
### Changed
- Send with an arrow button.

## [1.3.3] - 2026-10-10
### Fixed
- Open the chat without a pause by preparing command suggestions only while you type.

## [1.3.2] - 2026-10-07
### Changed
- Load earlier chat messages automatically as you scroll up, preserving your reading position.
- Move Telegram setup from the chat toolbar into Settings.

## [1.3.1] - 2026-10-07

- Format bold emphasis in replies and save explicit feature suggestions as feedback offline.

## [1.3.0] - 2026-10-07

- Show daily progress charts from saved practices, meditation, breath retention and completed habits.
- Keep charts in chat, select daily values, and show an empty state when no activity is recorded.
- Show donation cards with Bitcoin and Monero addresses, wallet links and browser donation links.

## [1.2.0] - 2026-10-07

- Understand natural conversation online with the same tools in Inner Breeze and Harmony.
- Save explicit app feedback offline and receive private developer replies in chat.

## [1.1.3] - 2026-10-06

- Keep longer conversations responsive when opening, scrolling and typing.


## [1.1.2] - 2026-10-06

- Write to today's Diary from chat, with the current time above each message.
- Ask for text when a Diary request has no entry yet, and preserve multiline messages.
- Insert a new line with Shift+Enter and send with Enter.
- Keep replies short when a request is unclear.
- Display the mirrored avatar beside replies.

## [1.1.1] - 2026-10-06

- Change color themes, light and dark mode directly from chat, and open Settings or Appearance.
- Keep the bundled companion available when its sidebar shortcut is hidden.
- Show a clearer firefly icon in the sidebar.

## [1.1.0] - 2026-10-06

- Place Lumi’s avatar beside her replies in a chat without a title bar.
- Complete habits for today and start WHM, meditation, Sun Salutation or breathing patterns directly from chat.
- Offer only commands supported by installed and enabled apps.
- Ask which habit to complete, choose it by name, and use compact autocomplete chips with case-insensitive matching and command spelling correction.

## [1.0.0] - 2026-10-06

- Meet Lumi, Inner Breeze's firefly companion, in a private local chat.
- Complete commands and todo names as you type, add todos, mark them complete, reopen them, and open your selected apps.
