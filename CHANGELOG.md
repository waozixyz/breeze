# Changelog

## [Unreleased]

- Start the move to standard React Native: `rn/` holds the breathing session
  written only against React Native 0.88.1 and common React Native libraries.
  `rn/stock.sh` builds it with the stock toolchain in `build/rn`.
  `benchmarks/react-native.py` measures that build against the Ziran build.

- Breathing patterns: an optional hold tone, one plain growing circle as in the
  original app, the timer only when turned on, and no more stall at each phase.

- Fix sounds stopping after the first one on Android 9.

- Show achievements and status or error messages as toasts, never as lines
  inside the page.

- Fix Android builds with the SDK's single `build/android` folder.

- Measure tree refresh, binding updates, layout and display submission
  separately in the Diary and floating Practice input benchmark.

- Verify that ending floating Practice on Android preserves the latest Diary
  edit and releases playback resources after returning from the background.

- Include the device keyring provider required by the embedded account settings.

- Let the app and navigation sleep between service checks during a quiet
  floating meditation. Taps and typing still wake the app immediately.

- Update the embedded Practice player so End and Cancel consume the tap and
  the visible countdown can tick without rebuilding the Diary screen.

- Keep the floating Practice player's circular close button fully inside the
  window. Confirm or cancel inside the player without losing a Diary draft.

- Publish platform packages on GitHub only and keep Gitea for source, tags
  and ZX packages.

## [2.2.0] - 2026-12-20

- Size the embedded Practice banner correctly from its first layout.

- Restore saved Practice selection and navigation before the first screen is drawn.

- Match Android launch to the light first screen and keep splash artwork inside the system mask.

- Offer timed quiet and suspended reminder modes with explicit resume, using
  the desktop clock so time asleep counts toward the temporary deadline.

- Add opt-in desktop break reminders using session-wide idle time. Restore a
  hidden window when a break is due while retaining its unsaved page, and pause
  reminders during Practice. Keep unsupported imported sound and input-blocking
  requirements visible instead of silently changing them.

- Observe account and preferred-node changes during fullscreen Practice, and
  reset the active session before it can keep using the previous account.

- Restore keyboard focus to the selected habit history date after returning
  from its details, and discard that focus target when the account changes.

- Show habit history continuously between its first and latest records, and
  keep local habit editing available during background synchronization.

- Keep hidden practice sessions in sync with background playback preference
  changes, preserving their timer and media pause state.

- Delete consecutive blank lines in Diary without leaving a stray carriage
  return or losing the formatting on adjacent paragraphs.

- Reduce repeated work when deleting styled text in long Diary entries and
  wait for a typing pause before scanning the draft for photos.

- Fix a crash when opening practice results and show a desktop notification
  when a practice finishes. Habit reminders continue while Breeze is running.

- Update the build SDK to read the ZX01 packages locked by Breeze so Android builds can reach signing.

- Keep journal paragraphs still during selection and scroll long entries
  when a swipe starts over the focused field.

- Open the journal and Sun Salutation directly while account updates run in
  the background. Keep the journal toolbar free of configuration controls.

- Keep the Pacer count at the last saved round if storage rejects a write.
- Accept both supported ZX01 guest revisions and reject incomplete images in the catalog tool.

- Remove the camera permission and OCR model from Android builds now that
  scanning lives in the standalone Printer app.
- Stop linking the retired Printing packages in Android development builds.

- Keep the embedded Diary editor responsive and its bottom tabs accessible while typing.

- Remove embedded printing and the dependency on Waozi Printing.
- Recognize double taps across the Wim Hof stage during holds. Allow the screen
  to sleep when paused or hidden and request it again on resume.

- Retire Library from Apps and saved pins while retaining local reading data.
- Add More apps with an Inkfinity preview and a Werkzeug link for supported
  installation sources.

- Build releases from the exact module revisions locked by Breeze.

- Include the 2.1.69 changes below, which were not published separately.

## [2.1.69] - 2026-12-17

- Double tap to breathe works again during Wim Hof holds, anywhere on the
  breathing stage, including with fingers that land a little apart.
- Keep the screen on during a practice session.
- Bring back the translucent Practice tab bar and banner buttons over the banner.
- Keep Habits rows ready while dragging the list instead of showing empty space.
- Stop Diary from stuttering between words: save after a two second typing pause.
- Put Diary toolbar settings at the top right beside the date and make Print a
  toolbar item you can show, hide and reorder. Opening Print no longer crashes
  on Android.
- Build Android releases with offline text recognition and show scanning as
  unavailable in browsers.

- Add an explicit local Android build with its own persistent signing key,
  full app features and no debug or guest markers, alongside the store app.

- Preserve the shared Practice theme as the default, keep the mini player above dialogs and allow app tiles to drag without a long hold.
- Share account-backed Lumi requests and simplify app configuration controls.

- Reuse the standalone Lists editor and account-scoped storage in Breeze;
  prefill diary booklets from the active account’s Lists and Habits.

- Resolve the complete current application package graph and link Lists, Printing,
  camera, OCR and PDF providers for direct Android development installs.
  Default to the production package and optimize ARM64 input and animation.

- Apply Breeze’s shared appearance to Practice, Lumi and the book reader, keep
  Start and Customize on one row.

- Start release checks for every master revision so code-only fixes cannot leave
  the release timer waiting for a build that was never triggered.

- Resolve shared launcher APIs and icons through the pinned `waozi/apps` package
  instead of importing files from a sibling checkout.

- Show a downloaded guest’s first view and first completed action without
  waiting for separate diagnostic writes. Save each round before acknowledging
  it and read the install record once per Guests page render.

- Resolve Entity’s wallet funding component during Breeze type checks.

- Keep the last verified Guest App and saved rounds when an update fails.
  Check the downloaded image and its identity before switching the install
  record. Cancel downloads when a signed catalog removes or changes the entry.
  Show download and staging times separately from opening the guest.

- Use Ziran's neutral app-link ABI to connect provider-owned journal and practice
  data to Habits. Pin independent app revisions without Diary/Practices depending
  on Habits, preserving existing records and installed v1 protocol bytes.
- Simplify website downloads: label AppImage directly and remove Chrome and web ZIP links.
- Add optional Walt checkout with exact BTC quotes, explicit Lumi account linking,
  saved payment attempts and recovery of the same issuer-confirmed order.
- Pin the shared checkout, distribution provider and owner-authorization modules.
  Merchant activation remains disabled pending credentials and Dew eligibility.
- Read immutable distribution identity instead of inferring direct distribution
  from missing Play billing. Keep Walt off for unknown, F-Droid and Play builds.
- Check decoded portable images and APK/bundle payloads for excluded connectors.

- Let large package downloads finish on slower connections when building releases.
- Load Tai Chi figures from the installed Linux package and use the system Wayland client with Mesa.
- Deliver Linux habit reminders while Breeze is hidden in its tray.
- Keep Linux tray controls and window recovery active during fullscreen practice.

- Make the Profile button outlined and visibly labelled so account setup is easy to find.
- Keep Guest Apps and catalog refresh in explicit debugging sessions and Android debug builds.
- Open Dew from Profile, create an account directly from its signed-out page and return through the account screens. Keep the existing store-specific purchase flow.
- Explain Lumi’s AI provider setup separately from the app account and Dew balance.
- Show that custom breathing settings save automatically and keep inhale/exhale durations valid in both editors.
- Distinguish holds after inhaling and exhaling, and show the saved breathing pattern name in session results.
- Separate Bitcoin, Monero and other-coin funding on supported nodes, with clear deposit states and clean transfer estimates.

- Verify signed guest catalogs on Android and keep installed guests available offline. Show open errors and report timings in milliseconds.

- Name the breathing patterns section consistently across languages so its heading covers all available rhythms.

- Build downloaded guests and host images as compact ZX04; validate revision 4 and zero flags in guest and package checks.
- Install publisher-signed downloaded guests from Apps > Guests. The Breeze Pacer guest keeps its rounds across sessions, with install, revoke, offline reopen and per-stage diagnostics.
- Swipe Practice banners with the mouse on the web. See workout duration, exercise count and equipment over new day and night scenery.
- Build a custom workout by tapping or dragging exercise blocks, reordering them and repeating groups. Custom workouts have their own banner.
- Keep display preferences on this device, separately for each app and account.
- React to Lumi messages from the context menu. Record, preview and play voice messages or transcribe drafts on a connected node with speech recognition enabled.
- Return to Apps from an unpinned app using the back arrow in its title bar.
- Right-click an app or press Shift+F10 to open it, pin or unpin it, or edit the layout.
- Keep the desktop Diary editor visible beside the calendar and show the book cover in Library on the web.

## [2.1.68] - 2026-12-15

- Restore clicks, text editing and calendar navigation in Diary on the web. Use the full desktop workspace and slimmer scrollbars.
- Attach images in Lumi, discover OpenAI and Anthropic models, and clear chat history.
- Let the Habits shop use the available width and prevent dragging Practice banners with a mouse.
- Show Inner Breeze in the Android launcher and a pencil for editing practice results.
- Restore the Inner Breeze launcher icon and package the Android app in ZX03 format.
- Stop using the phone’s motion sensors for Practice banners.
- Pick individual Wim Hof holds from a list below the chart, edit the duration in a dialog or confirm deletion.
- Show best and total holds for the selected period separately from overall practice time.

## [2.1.67] - 2026-12-14

- Choose apps for habit shortcuts without giving Breeze permission to see every installed package.

## [2.1.66] - 2026-12-14

- Keep saved breathing rounds when session history finishes loading.
- Confirm before ending a session with the mini-player close button. Cancel keeps it running.
- Pause, resume, go back or skip ahead in every practice. Hide the controls in Practice settings.
- See which narration voice is selected and switch bundled voices while other audio downloads.
- See the graph scale before saving a first session and the first result as a single point.
- Use the full customization area and choose a bell interval in minutes without repeated units. Selected durations keep their original case.
- Find Statistics and Settings together at the top right of each practice banner. Tap the chart to review sessions, correct hold times or delete an accidental round.
- Pan the banner gently from side to side. The person and ground stay together beneath a sharper sun or moon. Reduced motion keeps the scene still.

## [2.1.65] - 2026-12-14

- Keep breathing and workout sessions running while adjusting settings or using another tab. Drag, expand or dismiss the mini player.
- Adjust sound and playback from Practice. Choose a character from distinct previews and hear a more consistent Sun Salutation guide.
- Dismiss the guide with one tap and go back from app pages without leaving Breeze.
- Follow habit and diary downloads, keep today visible on narrow screens and swipe between diary days.
- See your own habits on sign-in without adding starter habits. Large downloads resume when the server is busy.
- Choose more compact or spacious controls and change colors without a flash of high contrast.

## [2.1.64] - 2026-11-28

- Learn Tai Chi through illustrated lessons, Foundations drills and Woman or Man playback.
- Start in Practices and keep timers, downloads and full-screen navigation steady when switching or resuming.
- Improve habit trends, account recovery and Lumi chat, with optional crash reports.

## [2.1.63] - 2026-11-05

- Correct text in lists and Lumi without cursor jumps.
- Keep Lumi chat ready while replies arrive, with Send and Cancel for developer reports.
- See color purchase totals and reward frequency in the shop.

## [2.1.62] - 2026-11-03

- Clearer Sun Salutation guidance and steadier practice audio.
- More reliable habit reminders and new reward pictures.
- Safer account backups and more reliable sync.

## [2.1.61] - 2026-10-29

- Sync no longer gets stuck after something is deleted.
- Photos in Trash stop using storage and are deleted after 30 days unless Diary shows them.
- Cleared remote data stays 30 days; importing the same key brings it back.
- The download is about 16 MB smaller.
- Chinese, Japanese and Korean text displays correctly.
- More of the app is translated, including Profile and update notes.

## [2.1.60] - 2026-10-29

- Hide apps from the library and restore them through Edit.
- Use one simple reorder grip to the left of app icons in list and grid views.
- Unify Profile rows and put sent friend requests beside names with a cancel action.

## [2.1.59] - 2026-10-28

- Keep habits, practices, session counts and game progress free of storage charges, even when account storage is full.
- Count custom notes, Diary and media toward storage, and keep progress syncing past queued uploads that need more space.
- Show full public IDs in centered, grouped fields.
- Connect automatically to Sunup when it is installed, while keeping an explicit push-off choice off.
- Turn habit reminders on by default for setups without a saved choice.

## [2.1.58] - 2026-10-28

- Show friend pictures and equipped Apfelwurm skins in leaderboards; hide repeated headings and single-choice selectors.
- Keep downloaded Arcade games and saved progress across updates.
- Show premium username prices, confirm Dew purchases and open top-up when needed. Existing usernames stay free to keep.
- Align Profile leaderboard columns and improve Friends input, profile pictures and app rearranging.

## [2.1.56] - 2026-10-28

- Open the keyboard when editing an account alias and copy the complete public ID from Profile.
- Show a full public ID where it fits; tap it for a scannable QR code and the full ID to copy.
- Use one shared Profile leaderboard, including Apfelwurm’s score and level alongside puzzle and practice rankings.

## [2.1.55] - 2026-10-27

- Retry Google Play prices when the store cannot load Dew packs.
- Open apps with a calmer, themed loading screen and their own icon.
- Learn Apps in one short guide, with current app options.

## [2.1.54] - 2026-10-27

- Buy Dew through Google Play in the Google Play version.

## [2.1.53] - 2026-10-27

- Top up Dew with Bitcoin, USDT and other coins through dew.waozi.xyz.
- The Google Play version uses current Android components.

## [2.1.52] - 2026-10-27

- Set an account alias with capitals, an @ or spaces; a taken alias now says so.
- Restore audio playback and account sync on Ubuntu Touch.

## [2.1.51] - 2026-10-27

- Open Link to reliably while choosing a new habit's icon.
- Choose diary, notebook, pen, pencil, writing, notes, keyboard and idea icons for habits and rewards.
- Link habits to Diary entries and add a linked habit after a practice's first session.
- Get a short count-in before each workout exercise.

## [2.1.50] - 2026-10-26

- Habits award coins when you record a recent day before you created the habit.

## [2.1.49] - 2026-10-25

- Download Arcade in under one megabyte; its games and their covers arrive separately.
- Arcade’s covers show only the game art; the download dialog shows the size.
- Install game editors with their required games and review the complete download size.
- Reuse Shovey’s downloaded artwork and sounds in its editor.

## [2.1.48] - 2026-10-25

- Arcade uses large rounded game covers in the same dark library on every device.
- Download Apfelwurm and other Arcade games individually while keeping installed games and saves.

## [2.1.47] - 2026-10-25

- App downloads show their progress and open the app when ready.
- Installed apps no longer show download sizes.
- Arcade can download each game separately from its smaller catalog.

## [2.1.46] - 2026-10-24

- Practices can update its session controls, guides and settings without reinstalling Breeze.
- Wim Hof reminders now count from the start of each breath hold, with clear Off, every 30 seconds and every minute choices.
- Dew works in every version of the app; the Play version doesn't offer top-ups yet.
- Prices show in Dew; the dollar value appears only when you top up.
- Games can reward you with Dew, such as Shovey's secret chest.
- 1 XMR now buys 10,000 Dew: your balance and every price are ten times larger and worth the same.
- Sending Dew to friends is paused for now.

## [2.1.45] - 2026-10-24

- Smoother on phones: apps run as native code, and Shovey runs over twice as fast.
- Apps ask before downloading and show one loading animation.
- Games repeat held keys and keep the screen on.
- Finishing an Arcade level no longer turns the screen black.
- New installs follow your device's language and start with Diary, Lists and Leaderboard.
- Diary and Photos keep each photo once, privately, for all your apps.
- Profiles show your @name or a short ID.
- Linux tray: Show or Hide comes first.

## [2.1.44] - 2026-10-23

- Lists: lists are chips that wrap onto more rows; pull the items down to show finished ones.
- Lists: the gear on a list opens its settings: name, who has access and their roles, invitations, and Delete.
- Your profile picture is shared with friends, and shared lists show everyone's pictures.
- Sun Salutation moves smoothly, like Tai Chi and the workout.
- On Linux the program is now called breeze.

## [2.1.43] - 2026-10-23

- Lists: tap an item to finish it, swipe right to edit it and swipe left to delete it.
- The desktop practice window has its own sound, Breath and double-tap controls.
- Sun Salutation follows the classic chart poses, and its guide shows the whole sequence.
- Jumping jacks in the 7-Minute Workout follow a calmer pace.
- Switching to and from Apps is quicker.

## [2.1.42] - 2026-10-22

- Keep practice animation smooth in the browser.
- Keep navigation responsive while apps open or update, including during a running practice.
- Restore clean F-Droid builds.
- Show distinct Photos, Radio and Library icons in Apps, including before installation.
- Open your shared Entity profile beside Settings, with your existing account and Dew balance.
- Follow a gentler Sun Salutation pace, with seconds per breath, a duration estimate and clearer audio settings.
- Keep knees and elbows aligned through Sun Salutation's Low Lunge and Knees, Chest and Chin transitions.
- Keep Sun Salutation repetitions and tempo, and Tai Chi lesson details, in linked habit sessions and across account sync.
- About lists only installed apps; published apps appear in More apps without a beta setting.
- Start installed practices reliably from Lumi while their content opens.
- See Dew and activity directly in Profile, with data management inside the Dew card.
- Achievement alerts name the award at the top right and can be turned off.

## [2.1.41] - 2026-10-22

- Reduce practice-animation stutter on slower browsers.

## [2.1.40] - 2026-10-22

- Keep practice animations smooth in browsers on slower devices.

## [2.1.39] - 2026-10-22

- Fix account sync, Shop borrowing and history, Android key backups and Profile navigation.
- Share photo storage between Diary and Photos and compress new uploads.
- Keep practice guides visible, browser animations smooth and web saves recoverable.

## [2.1.38] - 2026-10-21

- Track habits you want to avoid with a daily target of 0.
- Set custom coins per occurrence, including negative penalties and 0.
- Simplify Apps editing, settings, navigation and app loading; make Photos available to everyone.
- Diary and Photos share saved images and automatically compress new photo uploads.
- Fix Profile headers, scrolling, dialogs, font freezes and Android key backups.
- Fix large-account sync, false sync failures, sharing controls and activity and achievement views.

## [2.1.37] - 2026-10-20

- Leaderboard ranks each installed practice and each Arcade game you play, such as Shovey's levels solved.
- Swipe left or right to move between Practice's tabs.
- Astral Projection has its own cover, plus How to and Customize like the other meditations.
- Apps can keep their own colours inside Inner Breeze, so games look like themselves.
- Astral Projection has a gently floating animated figure and a shorter introduction.
- Existing profiles receive the Exercise preset linked to Workout, while deleted presets stay deleted.
- Narration can finish downloading during a practice and begin speaking the current guidance.
- Download errors use a short message without repeating that progress is saved.
- Profile brings activity, data, friends and achievements into consistent rows, with node settings under Account.
- Every achievement has its app's badge; filter the collection by apps installed on this device.
- Lists names who each list is shared with, and sharing is one icon.
- Diary can reopen immediately after closing while a download helper is still running.

## [2.1.36] - 2026-10-19

- Inner Breeze starts several times faster: installed apps such as Arcade open when you go to them.
- Opening Arcade takes a moment instead of several seconds on slower phones.
- An app you tap while it is still downloading opens as soon as it is ready.
- An app not yet on this device shows a download symbol, and its card shows the download's progress.
- Lists, Habits, Apps, Lumi, Arcade and Pushy draw faster and scroll more smoothly.
- Scrolling Habits no longer moves or opens a habit; hold a habit a little longer to move it.
- Drag the border beside habit names to widen or narrow the names column.
- Astral Projection: a 40-minute guided visualization with offline text and English narration.
- Sun Salutation follows the classic sequence: lunges with a knee down, knees, chest and chin, and cobra, switching legs each round.
- New 7-Minute Workout: twelve 30-second exercises shown by an animated guide, with rests, a countdown and tips.
- Practice has tabs for Meditation, Yoga, Martial arts and Workout; install or unlock any practice from its card.
- Breathing, meditation, Astral Projection and the workout come with the app, ready without a download.
- Leaderboard lists every practice you have installed, including Tai Chi and
  Astral Projection, in your Practice order, and leaves out the others.
- Lumi shares a few changelog highlights in chat after an update, once per version.
- Manage your name, picture and sync nodes in the redesigned Self profile.
- Install Radio to listen to three live ambient stations while using other
  apps and practices, with separate volume controls.
- Open installed apps directly from Android, Windows and Linux launcher
  shortcuts, using each app's existing account and data.
- Manage apps through a compact three-dot menu with Pin, Unpin and Install
  to launcher. Clear Apps search with the × shown while it contains text.
- Rename any app and choose its icon in Properties, in the app's three-dot
  menu. An update not yet installed or seen shows as a dot on that menu,
  with Update at the top.
- Choose guide and practice voices during setup, with download sizes for the
  selected language. Both start selected; you can turn them off or skip audio.
- Go back from optional audio to correct the language, including during a
  download. Your choices survive restarting the app.
- Use larger setup controls and continue directly when both voices are off.
- Android accessibility services can read controls and activate, focus and
  scroll them. Password values stay hidden.
- Habits' save, discard and delete confirmations can improve through Habits
  updates while keeping existing data and older installed packages working.
- Apps from the node show their own icon on Apps and in the navigation as
  soon as they are installed, not a plain grid until they first run.
- A day a habit is not scheduled on no longer takes a tap, so its empty
  space cannot add a check mark. An off day with something recorded on it
  still opens.
- Developer replies to your feedback appear in Lumi as replies from the
  developer, quoting the feedback they answer, like a reply in a chat app.
  Replies you received earlier change to this look too, and each reply shows
  once even when several of your devices fetched it.
- Settings › About lists the version of the Inbe harness, the package that
  carries the apps and updates them without a new app release, then each app
  you installed, including apps from the node.
- Open a web link in a Lumi message by tapping it in the message's words,
  where it shows in the theme's link color. Right-click a message to copy it.
- Apps from the node open only once they are on your device. An installed
  one starts when you open it; one still downloading stays closed instead of
  showing "Installing this app".
- Chess moves into Arcade, a set of games that also has Pushy, so the
  standalone Chess app no longer shows in your apps or More apps. Install
  Arcade from More apps to keep playing your saved and friend Chess games.
- Habits earn coins, more for hard ones, to spend on your own rewards in the shop.
- The habit shop scrolls smoothly, even with its grid of symbols open.
- Rewards can show 28 more symbols, such as weed, cigarettes, beer, wine, fast food, sweets, TV and games.

## [2.1.35] - 2026-10-17

### Added
- Chess in More apps: play the computer or a friend.
- More apps shows new node apps without updating.
- Settings › About › Show beta apps lists apps in testing.
- Photos (beta): your photos by day, encrypted, on all devices.
- Diary is Markdown with inline photos, kept in Photos; each day has a gallery.

### Changed
- Photos go to every node with photo upload on.
- Answer a developer's reply through Lumi.

### Fixed
- Sideways camera photos are upright in Diary on desktop.

## [2.1.34] - 2026-10-15


### Added
- Dew in Profile: top up with Monero in its own window, and pick Free, 1 GB or 5 GB storage priced in Dew. Every Dew amount, from your balance and plan prices to the Tai Chi price, also shows its value in XMR and US dollars, and top-ups show the dollar value of Monero. Monero is offered only outside Google Play.
- Share a list after a friend accepts its invitation.
- 24-form Tai Chi with progress, characters, music and spoken guidance, unlocked once with Dew and recognised on every device of your account, with its discount and download size shown before unlocking (not on Google Play).
### Changed

- Reliable Dew balances, with minimum top-ups and confirmations.
- Manage practice downloads in one window on the Practice screen.
- Tai Chi narration in a female or male voice, chosen in Tai Chi's Customize; the monk speaks with the male voice.
- Choose each practice's narration language in its Customize, from a list where an icon downloads or removes each language. Narration in the app's language downloads by itself, and Lumi's guide voice now downloads in the app's language instead of coming inside the app.
- Compact Lists tabs and larger task controls.
- Lists tabs look like tabs: the open list is underlined, with no box around the row.
- Lists' Share and Invitations open in a compact dialog over the list.
- Top up Dew centers the Monero address under its QR code.
- Profile shows how much of your storage is used, with a bar, next to your plan and in Storage plans.
- Free storage is 20 MB. Profile shows the free storage your sync node gives instead of a fixed size.
- Diary photos sync as one encrypted copy each, about the photo's own size on your sync node instead of about four and a half times, and are no longer stored twice on your device. Photos added before upload the same way and free their old space on the node.
- Every practice is optional: Practice shows only installed ones. Wim Hof comes installed and can be removed; Meditation and Breathing Patterns come with the app and are added without a download.
- Manage practices lists every practice with its size and one button: Install, Buy for a paid practice, Cancel while it downloads, or Uninstall once it is on Practice. Uninstalling a downloaded practice asks once, then frees the space; one that comes with the app just leaves Practice. Drag a practice by its handle onto another to change the order Practice shows them in. Your progress stays either way.
- Lumi asks to download or unlock a practice before starting one that isn't on your device.
- A new install comes with Lumi, Habits and Practice, in that order; add Lists, Diary and Leaderboard from More apps. The apps you install or remove and the order of your pinned apps follow your account to your other devices, and a newly signed-in device takes your account's apps instead of replacing them.
### Removed
- Donations: the reminder, About's Donate button and Lumi's donation links. Dew is how you pay in Inner Breeze.
### Fixed
- Sync no longer gets stuck on Review sync changes: Android merges large changes again, and a closed review stays closed until your account has newer data.
- Android: closing the floating practice window with its X ends the practice.
- Practice downloads show their real size, and each practice's pictures come only with its download.
- Diary adds every photo you pick, online or offline, even when your sync node is full. A full node only keeps new photos from syncing there.
- Practice no longer gets stuck showing another device's practice after that device closed during it: a session that stops updating for a minute is gone, and a device that closed mid-practice ends its session when it opens again. Another device's practice always has Close, and one that stopped updating has End this session.
- Habits no longer jump when you open a habit or Inactive habits: when the table will need to scroll, its scrollbar shows from the start, with the days that fit beside it.

## [2.1.33] - 2026-10-13
### Added
- Lumi guides you through each screen.
- Lumi understands habit requests offline.
- Lumi asks before going online.
- Your own AI provider for Lumi.
- Tap Lumi and she swirls.
### Changed
- Sun Salutation follows your breath.
- Span habits: one Good when, length first in statistics.
### Fixed
- Synced habit settings and days never revert to older copies.
- Android: opens about two seconds faster.
- Desktop tray shows the current logo.
- Progress bars fill visibly in every theme.

## [2.1.32] - 2026-10-13
### Added
- Drag habits to reorder or deactivate them.
- Habits get icons, schedules, times and daily questions.
- Questions can compare with your average.
- Apps asks before downloading app updates.
### Changed
- Habits is a table of the last seven days.
### Fixed
- Android: the floating practice window opens from Recents and shows results.
- The donation reminder shows on one device only.
- Held keys repeat in text fields.
- The breathing count is readable; older habit entries edit again.

## [2.1.31] - 2026-10-11
### Fixed
- Android: after the floating practice window, the app fits the screen again instead of running under the status bar and navigation and losing its sides.

## [2.1.30] - 2026-10-11
### Fixed
- Long menus, such as the colour theme, scroll by touch and open at your choice.
- With a menu open, tapping the navigation closes it and switches screens in one tap.
- Menus stay above the navigation instead of hiding their last options behind it.
- Web: the app is sharp on high-density screens instead of magnified and blurry.
### Changed
- Icons are sharper on the web.

## [2.1.29] - 2026-10-11
### Fixed
- Scrolling Lumi's commands keeps the keyboard open.
- New habits show each colour choice in its own colour.
- Leaving Wim Hof no longer freezes the app for a few seconds.
- The app no longer freezes just after launch while it checks for app updates.
### Changed
- Scrollbars use your theme's colours and show how much is in view.
- Apps rearranges to fill the window's width.

## [2.1.28] - 2026-10-10
### Added
- Connect a phone and a computer by QR code in Profile.
- Leaderboard is its own app.
- Profile > Data shows each sync node's storage.
### Changed
- Profile holds your account, data and Telegram; Settings holds device preferences.
- Diary shows bold text as bold.
- On desktop, a minimized practice opens in its own window.
### Fixed
- Linux: text uses Inner Breeze's fonts again.
- Smoother minimized breathing count.
- The desktop close prompt shows above Apps.

## [2.1.27] - 2026-10-10
### Added
- End a held breath from the minimized practice window with Breath or a double tap.
- Lumi feedback includes the app version, device and system.
### Fixed
- Picture-in-picture opens when you leave Inbe during a practice and returns to it.
- Lumi keeps answers that arrive during picture-in-picture.
- Lumi says whether feedback reached the developer and keeps it to retry.
- Feedback saved by older versions is now sent.
- Fix a startup crash on 32-bit Android phones.

## [2.1.26] - 2026-10-09
### Added
- Detach a running practice into its own resizable desktop window.
- Keep the practice visible over other Android apps with picture-in-picture, which you can turn off in Settings.
### Changed
- The minimized practice window is taller and shows the breath count, time left or phase.
- Diary saves quietly, without a "Waiting to save" note.
### Fixed
- Show the keyboard in Diary on Android.
- Keep the practice window over Apps.
- Open Lumi without freezing the practice window.

## [2.1.25] - 2026-10-09
### Changed
- Minimized practices show their live circle or figure in a resizable window and return to the page you started them from.
### Fixed
- Stop syncing from pausing the breathing circle while you practice.
- Keep breath sounds playing while a practice is minimized.
- Animate the Wim Hof breathing circle smoothly, including its Customize preview.
- Keep Wim Hof timing accurate when the frame rate varies.
- Skip repeated account checks on unchanged animation frames.

## [2.1.24] - 2026-10-09
### Fixed
- Open the breathing animation, background music and other menus reliably again.
- Use the In / Out breathing animation you choose in Wim Hof sessions.
- Offer Test for your own imported music instead of "Audio not installed".
- Keep the breathing circle smooth on phones signed in to an account.

## [2.1.23] - 2026-10-09
### Added
- Customize KSS in Appearance with live preview, per-app styles, an inspector, undo, and reset to defaults.
- Ask Lumi to read, preview, and save appearance changes while preserving your existing customizations.
### Fixed
- Keep Telegram as input to Lumi without bot notifications; retain messages, replies and full history in Lumi.


## [2.1.22] - 2026-10-08
### Added
- Minimize a running practice into a small window and keep using the app.
### Fixed
- Keep Diary opening with existing entries in the same account.
- Keep practices and sound running in the background.
- Support swipe typing and corrections from Android keyboards.
- Stop repeated Lumi chat uploads.
- Keep navigation visible on the practice home screen.
- Open Lists, Diary and settings faster.
- Lumi in Telegram replies in seconds and shows your tasks and habits.

## [2.1.21] - 2026-10-08
### Changed
- Clearly mark the selected app in navigation and Apps, including while hovering or pressing.
### Fixed
- Keep text sharp and stable throughout the zoom range.
- Keep Appearance labels readable at large zoom by wrapping them above their controls.
- Keep the selected navigation shortcut visible when changing apps or zooming on narrow screens.

## [2.1.20] - 2026-10-08
### Changed
- Keep Apps beside your desktop favorites without a large empty gap.
- Open Profile beside Settings in Apps, without a fixed desktop Profile shortcut.
### Fixed
- Fix blank desktop pages when regional settings use comma decimals.

## [2.1.19] - 2026-10-08
### Added
- Create or restore an account in Telegram's Mini App, with an encrypted recovery backup saved on your device.
- Connect Telegram with approved, expiring Lumi access without sharing your account's private key.
### Changed
- Keep Telegram access limited to Lumi and let you revoke it from Inbe.
### Fixed
- Preserve existing account data when account setup or recovery is cancelled or fails.

## [2.1.18] - 2026-10-08
### Changed
- Show each app's bundle size in Apps and favorites.
- Start with the searchable Apps screen and ready-to-use apps, without an install chooser.
- Give new users Lumi, Habits and Practices as their first three favorites.
- Arrange favorites by dragging app tiles in Apps, with no separate Apps and Favorites settings page.
- Remove the extra Inbe heading above Apps.

## [2.1.17] - 2026-10-07
### Changed
- Choose apps from a searchable library with a compact favorites dock on mobile and desktop.
- Pin up to two favorites without removing other apps or their saved data.
- Open Profile and Settings from the app library, with a Profile shortcut on desktop.

## [2.1.16] - 2026-10-07
### Changed
- Open faster by keeping feature packages loaded and loading language fonts only when needed.
- Use Android's installed fonts with automatic character fallback where available.
- Prepare Android audio when first used so it no longer delays opening the app.
### Added
- Show a loading indicator on Android until the first app screen is ready.

## [2.1.15] - 2026-10-07
### Fixed
- Open Telegram sync links on Android when the installed chat app is hidden from app availability checks.
- Open Lumi in the installed Telegram app on Android, with a web link available when Telegram is not installed.

## [2.1.14] - 2026-10-07
### Changed
- Scroll up through Lumi chat history without Older and Newer buttons, keeping your place when replies arrive.
- Connect, view connection status and disconnect Telegram from Settings under Sync with Telegram.

## [2.1.13] - 2026-10-07
### Changed
- Merge sync data directly from the action buttons below the change list, without a separate Apply step.
- Review clearer sync changes with colored additions, removals and edits, and fewer repeated or empty details.

## [2.1.12] - 2026-10-07
### Fixed
- Display bold emphasis in Lumi replies and recognize app feature suggestions as feedback offline.
- Keep app text visible when upgrading to the new Lumi formatting.

## [2.1.11] - 2026-10-07
### Added
- Ask Lumi for progress charts and donation links directly in chat.
- Talk naturally with Lumi online, with a daily account allowance and access to app actions.
- Save app feedback from chat, send it when connected, and receive developer replies in Lumi.
### Fixed
- Keep feedback available when online chat is disabled or its allowance runs out.

## [2.1.10] - 2026-10-06
### Fixed
- Open and scroll Lumi smoothly, including longer conversations.
- Use a checkmark for Lists so it is easy to distinguish from Diary.

## [2.1.9] - 2026-10-06
### Fixed
- Keep hidden apps installed so adding them back to the sidebar works immediately offline.
- Preserve the selected page during upgrades and restore missing shortcuts for selected apps.
- Keep the interface responsive if an app fails to reset, and reduce repeated work in Lumi chat.
- Open the Android keyboard correctly when writing to Lumi.

## [2.1.8] - 2026-10-06
### Changed
- Call sidebar items Apps throughout setup and settings.
- Use Shift+Enter for a new line in Lumi chat and Enter to send.
### Fixed
- Save Diary entries from Lumi chat with the current time above your message, including multiline text.
- Ask for the entry text when a Diary request is sent without it, and keep replies short when a request is unclear.
- Show Lumi’s mirrored avatar beside replies so the companion faces the conversation.

## [2.1.7] - 2026-10-06
### Changed
- Manage Lumi and all other apps in one compact list with icons, drag handles and add/remove controls.
- Include Lists and Diary with the app so every app can be added to the sidebar offline.

## [2.1.6] - 2026-10-06
### Changed
- Manage installed and available apps together in Settings, with drag reordering, trash controls and quick reinstallation from saved packages.
- Keep Lumi included as the app companion while allowing her sidebar shortcut to be hidden, with an outlined firefly icon matching the other navigation icons.
- Let Lumi change themes and appearance directly through chat and app tools.
### Fixed
- Keep sidebars steady while dragging the scale slider and apply the new scale on release.
- Keep Settings available in the final sidebar position.
- Honor every checked startup app, including Diary, and report Diary correctly when opened in Harmony.
- Exit promptly when Quit is pressed in the close dialog.

## [2.1.5] - 2026-10-06
### Changed
- Chat with Lumi in a simpler conversation view, with her avatar beside replies and a standard app icon.
- Let Lumi complete today’s habits and start practices immediately, including WHM.
- Show Lumi commands only for installed and enabled apps.
- Ask which habit to complete, choose it by name, and use compact autocomplete chips with case-insensitive matching and command spelling correction.

## [2.1.4] - 2026-10-06
### Added
- Meet Lumi, Inner Breeze's firefly companion, as the first recommended app and home screen.
- Chat privately with Lumi, complete commands and todo names as you type, and add, complete or reopen todos locally.
### Fixed
- Restore missing characters in translations and mixed-language labels, including the Android language picker.

## [2.1.3] - 2026-10-06
### Fixed
- Restore translated text after the app packages load, and refresh translations when packages change.

## [2.1.2] - 2026-10-06
### Changed
- Call the independently installed features Apps, with a translated app picker and separate versions in About.

## [2.1.1] - 2026-10-06
### Added
- Attach, browse and remove Diary photos while preserving imported originals.
- Load graphics, translations, fonts and styles from app packages so these resources can update without replacing the APK.
- Update the app picker, Diary and Lists screens through their app packages.
### Fixed
- Keep browser account signing and update checks working with the current web runtime.
- Keep importing saved account data working in the browser.

## [2.1.0] - 2026-10-06
### Added
- Choose recommended Habits and Practices or download optional Lists and Diary from the app picker.
- Receive verified app updates independently, with a switch to disable automatic updates and a manual update check.
- Sync selected apps with your account, including removals, while keeping saved data on each device.
- Write private daily entries in Diary and browse them by calendar, preserving the existing Harmony entry format.
- View the main application version and each app version in About.

## [2.0.12] - 2026-10-06
### Fixed
- Restore banners and navigation icons when returning to the Android app or changing orientation.
- Keep images from disappearing or showing font characters after graphics resources are recreated.
- Restore missing characters in translated screens.
- Keep Classic and Lightfield styles working on profile actions.

## [2.0.11] - 2026-10-04
### Changed
- Lists, Habits, and Practice now load as separate modules inside Inner Breeze, with shared navigation, settings, and saved data.

## [2.0.10] - 2026-10-02
### Changed
- Smoothed the outlines of all four Sun Salutation characters during movement.

### Fixed
- Corrected the women's neck placement and removed white fringes and specks around their clothing.

## [2.0.9] - 2026-10-02
### Added
- Choose between four painted Sun Salutation characters in Customize. Your choice is saved and appears in the practice, pose previews, and guide.

### Changed
- Replaced the previous Sun Salutation character with the four banner-inspired designs. The men wear distinct rust-and-charcoal and indigo-and-sand outfits.

## [2.0.8] - 2026-10-02
### Fixed
- Fixed an Android startup crash after upgrading from older versions, while preserving saved preferences and practice history.
- Keep drawing the app when a device cannot allocate the graphics buffers used for screen transitions.
- Show the selected breathing speed, round count, breath count, and pause duration in Wim Hof customization.
- Keep the progressive start-speed editor's preview and slider visible.

## [2.0.7] - 2026-10-01
### Added
- Mini mode provides a compact practice window without changing your saved window or navigation settings.
- Habits now have separate overview, statistics, and edit pages, with a dialog for recording daily counts and clearer week and month calendars.

### Changed
- Prebuilt FreeBSD packages are temporarily unavailable.
- Sun Salutation now uses a painted character with smooth movement through all twelve poses, consistent proportions, and clean transitions without crossfading.
- Practice customization and guides use the full screen, and Sun Salutation shows a simple seconds counter without the distracting progress bar.
- Improved phone performance, touch responsiveness, text sizing, and Japanese and Chinese text wrapping.
- Refined Settings, Profile, Lists, habit cards, session controls, and mood check-in buttons. Desktop users can zoom with Ctrl and the mouse wheel.

### Fixed
- Music keeps playing when you switch tabs inside the app or leave practice customization.
- Restored sound and music playback in the web app.
- Appearance dropdown menus stay above the Layout card and other settings, keeping every option visible and selectable.
- Practice Customize and How-to actions now open the correct pages, and carousel swipes reliably change practices.
- Animated screens keep their controls visible, and navigation transitions finish before accepting the next action.
- Habit statistics no longer crash, and saved habit counts and imported records are retained correctly.
- Opening a habit card keeps your place in the list instead of scrolling back to the top.
- Habit day counts sit centered inside each circle, in a color that stays readable on every habit color.
- Deleted sync records stay deleted across devices, and restoring an account preserves local changes waiting to sync.
- Web and browser add-on text stays sharp at different text sizes, display scales, and zoom levels with the Canvas renderer.
- Cancel reliably closes the exit-session dialog without interrupting the practice.

## [2.0.6] - 2026-09-22
### Fixed
- Selected app color themes now keep their backgrounds, cards, and text visible. Theme catalogs are included in every build, and an unavailable palette falls back to readable built-in colors.

## [2.0.5] - 2026-09-21
### Changed
- Session details now show the practice name, time, and round count above clearly separated round rows with larger hold times and easier-to-tap edit and delete actions. Editing a round highlights its value and provides a labeled number pad with separate Cancel and Save actions.

## [2.0.4] - 2026-09-21
### Changed
- The account screen shows the connected alias, automatic sync progress, and counts for habits, history days, sessions, friends, lists, and list items.
- Habits show a distinct mark for days completed through a practice session.
- Importing an account key offers Merge or Replace before changing local data, with clear details about each choice.
- Profile offers Connect Account, and the sync screen offers Import .key when no account is connected.

### Fixed
- Restoring an existing account now retrieves its username, friends, habits, history, and sessions from the complete account data.
- Lists and their items now sync across devices, including completed items and changes made on another device.
- Sync status shows the current upload or restore step instead of staying on a generic syncing message.
- Connecting an account starts automatic sync without leaving a stale status message behind.

## [2.0.3] - 2026-09-20
### Fixed
- Web and browser builds can connect to compatible custom sync servers when you choose one.
- Browser extensions no longer request access to the Inner Breeze website.
- Chrome break reminders now follow the app's settings and Rest Now action.

## [2.0.2] - 2026-09-20
### Fixed
- Habit editor section headings and reminder details now align with their rows.

## [2.0.1] - 2026-09-20
### Fixed
- Existing installations reset navigation once to show Lists, Habits, Practice, and Settings in that order. Changes made afterward are kept.

## [2.0.0] - 2026-09-19
### Changed
- Added cat, sea turtle, and crescent moon profile pictures in place of three similar tree choices.
- Added the new peaceful meditation logo and made it the default app icon, with app icon selection available from Appearance.
- Updated Kryon controls, navigation, styling, and text editing throughout the app.
- Material is now the default style. Choose Material, TK, or Lightfield in Appearance, with color themes available within each style.
- Navigation customization has cleaner spacing and smoother reorder handles.
- Desktop development runs keep their settings and sync account separate from the installed app.
- Completed list items now move behind a Show Completed toggle instead of staying mixed into the active list.
- Practice controls sit closer to the bottom navigation while preserving the image fade.
- Session results now show a clearer round chart and a compact summary for single-round practices.
- About now uses proper Discord, Telegram, and GitHub icons, and the support dialog has cleaner donation address previews.
- Removed the Vanilla style and the startup style-selection screen.

### Fixed
- Existing Android installations now move their private data to the consistent Inner Breeze location while preserving habits, sessions, settings, and sync details.
- Desktop, web, and Windows installations now use the same Inner Breeze data location, moving existing data there on first launch instead of leaving it behind.
- Backups exported by earlier releases import again, including archives named after the previous app identity.
- Restored profile pictures in Settings and Profile. The picture picker now displays its full grid and uses standard scrolling and selection.
- Settings row labels and icons now share the same vertical alignment.
- Settings now uses one consistent modern screen instead of switching between duplicate layouts.
- Sidebar switching is stable at responsive breakpoints instead of jittering between navigation modes.
- Guide and modal panels remain visible with Material styling instead of showing text over the underlying screen.
- Guide screens and practice previews are placed correctly across phone and desktop sizes.
- Guide cards now have a clear heading, and tapping outside a focused control dismisses its focus.
- Scrollable Settings pages leave comfortable space above the bottom navigation at larger text scales.
- An unnamed local profile now has a neutral label in the navigation card.
- Settings navigation opens the Settings overview, with improved bottom navigation and click handling.
- Older navigation layouts now place Lists before Habits, Practice, and Settings.
- Lightfield buttons and glow settings now update with the selected style, and glow is scoped to styles that support it.
- Material sliders keep labels and values readable instead of floating too high or drawing white text on pale slider fills.
- Android masked app icons use a gentle blue background instead of black.
- Web loading screens and browser icons now show the current meditation logo.
- Emptying a list no longer restores the initial sample data.
- Improved text selection, keyboard focus, and composition handling when editing text.
- Connecting to sync runs in the background so network requests do not block the interface.
- Sync retries temporary connection failures automatically without losing queued changes.
- Automatic friend-list retries stop when account details need attention, and retry delays recover safely from invalid saved counts.
- Profile shows actionable sync status instead of internal repair messages.
- Restoring an account key now starts synchronization and retrieves the account alias and existing friendships. Friend lists remain available when leaderboard loading fails.
- Restoring a profile now reliably recovers habit history and session data alongside the alias and friends, including on Android.
- Sync no longer asks you to upgrade just because the server supports a newer sync protocol.
- Sync connection and account errors now display readable, translated messages.
- Desktop update links now use the current Inner Breeze release location.

## [1.9.19] - 2026-09-04
### Added
- Replaced the legacy pixel UI icons with a cohesive MingCute-based icon set, packed into efficient embedded spritesheets with separate full-color assets for profiles, platforms, payments, languages, and logos.

### Changed
- Navigation and practice controls now use larger, clearer icons.
- Volume controls now show distinct muted, low, medium, and maximum-volume states.
- Updated the bundled Kryon runtime with smoother antialiasing, tear-free presentation, improved text editing, and more reliable desktop menus.

### Fixed
- Pressing Escape now closes stack/sidebar navigation before applying the normal screen-level Escape action.
- Fixed a Windows build collision between Kryon and the Win32 `DrawIcon` API.

## [1.9.18] - 2026-09-04
### Added
- Every practice now includes a guided How-to with clear steps, swipe navigation, and labeled controls.

### Changed
- The Wim Hof guide now uses four focused pages with a prominent safety warning, breathing previews, progress indicators, and direct access to practice settings.
- How-to controls now provide consistent hover, focus, keyboard, and touch feedback across supported devices.

### Fixed
- Exiting a practice started from How-to now returns to the normal Practice screen instead of reopening the guide.
- On Windows, the title-bar close button and Alt+F4 now honor the selected close behavior, including showing the Keep running or Quit prompt.

## [1.9.17] - 2026-08-30
### Changed
- Web habit check-ins now update more smoothly, reducing the visible flash when changing a habit.

### Fixed
- Web screen navigation now keeps stable browser routes, so opening or returning to a screen uses the expected address.
- Language selection and onboarding settings now persist reliably before returning to the main screen.
- Stack sidebar navigation no longer shows a stray black line or overflows at the bottom.

## [1.9.16] - 2026-08-29
### Changed
- Sync remains compatible with existing secure account keys and synced data.

### Fixed
- Fixed web sync key import stability in Firefox.

## [1.9.15] - 2026-08-29
### Fixed
- Fixed a web startup stability issue that could affect browser smoke checks after reload.

## [1.9.14] - 2026-08-29
### Changed
- Updated the bundled Kryon runtime to the latest release for improved web runtime compatibility.

## [1.9.13] - 2026-08-29
### Changed
- Sync now uses the protocol v4 secure data format when the account has been migrated, while keeping the transition path compatible with existing synced data.

### Fixed
- Secure data migration now appears only for connected accounts that still need migration, and shows progress while the update is running.
- Sync migration no longer leaves stale queued changes after all local data has been uploaded in the secure format.
- Profile and sync account text can be selected by double-clicking.
- Desktop startup no longer fails when the single-instance lock is unavailable.
- Android landscape layouts now respect system bars and display cutouts.
- Android releases now include the expected per-ABI APK downloads alongside the universal APK.

## [1.9.12] - 2026-08-28
### Changed
- Web builds now use the Canvas renderer directly, so browsers without WebGL no longer need a fallback path.
- Sync account IDs now display in a compact first-four/last-four format in profile and sync settings.

### Fixed
- Importing a sync key now connects the account automatically once the key is accepted.
- Background sync no longer blocks or interrupts starting a practice.
- Start Practice now remains responsive while sync is running in the background.
- Profile and sync account text can be selected reliably with double-click and drag selection.
- Web console output is quieter during normal startup and sync.
- Android UI scaling now uses the best detected device scale, fixing undersized menu text on tall phones.

## [1.9.11] - 2026-08-28
### Changed
- Practice screens now show only the practices that are currently available.
- Desktop tray status now shows the active practice and phase in the tooltip where supported, and in the tray menu as a reliable fallback.

### Fixed
- Sync now runs only after an account is connected to a saved sync server.
- Existing synced accounts keep their connected state after upgrading, while disconnected accounts no longer start background sync, social refreshes or websocket listeners.
- Profile Data now distinguishes disconnected sync accounts from missing accounts.
- Android practice notifications now keep showing the current phase and timer while a practice is running.

## [1.9.10] - 2026-08-25
### Added
- Completed practices now show a results screen with session details and a mood check-in before returning home.
- Statistics now include mood-after-practice trends for saved sessions.

### Fixed
- Android bottom navigation icons now render correctly on affected devices instead of disappearing or being clipped.
- Android no longer opens the soft keyboard when the app starts.

## [1.9.9] - 2026-08-22
### Fixed
- The practice screen now always shows all four practices: Wim Hof, Pattern Breathing, Meditation and Sun Salutation.
- Android installs now fail with clear device, ABI and signing diagnostics instead of stalling or choosing the wrong target silently.
- Pattern Breathing now plays the inhale and exhale cues in the correct direction.
- Pattern Breathing keeps the phase text readable against bright breathing circles and shows the cycle and session timer at the top of the session screen.

## [1.9.8] - 2026-08-21
### Added
- Desktop break reminders now include a Habits action beside the practice launch buttons, so habits can be managed directly from a break window.

### Changed
- Store screenshots now focus on Android-relevant practice and habit screens, including Pattern Breathing, Meditation, Sun Salutation and multiple Material color themes.
- Fastlane screenshot exports now use compressed PNG files consistently for Google Play and F-Droid metadata.
- Regenerated Google Play and F-Droid screenshots with the corrected practice artwork, Pattern Breathing, Habits, Wim Hof how-to and Cobalt dark screens.

### Fixed
- Screenshot scene setup now opens the intended Habits overview, Habits statistics, Meditation and Sun Salutation screens.
- Native screenshot capture now exits cleanly and writes valid PNG rows for downstream image tooling.
- Practice banner images now resolve from the embedded asset table on Android/native builds, preventing missing or faded-looking artwork in packaged releases.
- Donation wallet buttons now open Bitcoin and Monero URI intents through Kryon and show a clear toast when no wallet app is installed.
- Monero and Bitcoin donation links now use minimal address-plus-amount wallet URIs for better compatibility with Cake Wallet and other wallet apps.
- Web and browser-extension builds are available again after fixing secure donation-link handling.

## [1.9.7] - 2026-08-20
### Added
- Pattern Breathing is now available wherever practice-specific options are shown, including the leaderboard, habits and music assignment.
- Every practice can now have background music assigned directly from its practice settings.

### Changed
- Audio settings now use one music import action and show the practices that already have music assigned.
- Practices are ordered consistently as Wim Hof, Pattern Breathing, Meditation and Sun Salutation.
- Practice banners now follow the active visual style, sit cleanly inside their rounded borders and keep a small bottom gap from the controls below.

### Fixed
- Leaderboard filtering keeps showing the last loaded rows while fresh data loads, instead of replacing the table with a loading placeholder.
- Breathing-pattern leaderboards now keep the full friends list visible instead of collapsing to only the current user.
- Leaderboard streak ties now use the secondary stat when one exists, such as average hold for Wim Hof.
- Music download, install and playback-test status messages are now translated.

## [1.9.6] - 2026-08-19
### Changed
- Donation reminders now wait until 30 completed practices, repeat only after another 30 practices, and offer Donate, Skip, or Dismiss forever without a separate remind-later option.

### Fixed
- Web builds now fall back to the Canvas renderer automatically when WebGL is unavailable, instead of stopping on a WebGL-disabled message.
- Canvas hover cursors now update consistently while using the Canvas renderer.
- Break reminders and break settings stay desktop-only and no longer appear in the Web settings sidebar.
- Desktop break timer windows now stay visible when switching workspaces.

## [1.9.5] - 2026-08-19
### Added
- Desktop update notifications: the app checks once a day for a new release and shows a toast plus a row in Settings → About. AppImage and Windows users can download and install the update from there — the download is checksum-verified and, with one click on "Restart to update", replaces the app in place. Linux package, Snap and Flatpak installs are left to the system's own updater, and AppImage builds now also carry AppImageUpdate delta-update information.
- Windows releases now also ship a classic installer (inbe-windows-setup) beside the portable zip, and a winget manifest is submitted on each release, so Windows 10/11 users can install and auto-update Inner Breeze through winget.
- A gentle monthly donation reminder can now be postponed, skipped for the month, dismissed forever, or opened directly in a wallet on native builds.

## [1.9.4] - 2026-08-17
### Fixed
- Desktop break, timer and other auxiliary windows now render upright and stay visually in sync when more than one window is open.

## [1.9.3] - 2026-08-17
### Added
- Custom MP3 music can be imported and selected independently for Wim Hof, Meditation and Sun Salutation practices.

### Changed
- Running sessions now provide separate top-left controls for sound effects and background-music volume.

### Fixed
- Custom MP3 tracks now decode and play during Wim Hof sessions, including after restarting the app; previewing music no longer starts a practice.
- Music download failures now offer clear Cancel and Retry actions instead of ambiguous buttons.
- Daily break progress and skipped state persist across app restarts and reset only at the configured daily boundary.

## [1.9.2] - 2026-08-17
### Added
- Breathing Patterns with Box, 4-7-8, coherent, extended-exhale and custom timed breathing sessions.
- Android Health Connect export for meditation, breathwork and sun-salutation sessions.
- Android home-screen widget, quick-settings tile and launcher shortcuts for starting practices.
- Interval bells for meditation: chime every 1/2/5/10/15/30 minutes (off by default).
- Weekday schedules and reminder times for habits, with support for up to 32 habits.
- CSV export of session history from Data & export settings.
- Practices can be started directly from a break and count as taking that break.

### Changed
- Profile now uses clear top-level tabs for profile details, sync, data, friends and leaderboard.
- Leaderboard shows all useful statistics together in one sortable table; average hold appears only for Wim Hof sessions.
- The default Meditation habit now tracks sessions from Wim Hof, Meditation and Breathing Patterns.
- Breathing Patterns has a cleaner layout, smoother animation and keeps running when the app loses focus.
- Refreshed the Breathing Patterns and Meditation artwork while retaining the original Wim Hof banner.
- Simplified the Meditation screen and removed the redundant how-to section.

### Fixed
- Profile and leaderboard loading states no longer display misleading zero values while data is loading.
- Fixed delayed or stale leaderboard results, duplicate Wim Hof entries and unreadable selected-button text.
- Fixed profile name display, text-field focus styling and profile picture icon colors.
- Fixed a corrupted notification-icon context menu and removed redundant tray and Practice-screen Show controls.

## [1.9.1] - 2026-08-16
### Added
- Breaks render in their own centered always-on-top OS window (desktop): the main window - even hidden to tray - is no longer taken over; Postpone/Skip/Rest-now are clickable in it and right-click opens Break settings.
- The timer HUD is drag-and-drop movable anywhere on screen, remembers its position across restarts, hides disabled timers entirely, and right-clicking it opens Break settings; it stays visible during a break showing the remaining rest time.
- Desktop Device settings: startup mode (show window / start minimized to tray) and on-close behavior (ask / always keep running / always quit).
- Single-instance: launching replaces an existing instance by default (graceful SIGTERM handover via a PID lock; screenshot mode is exempt).

### Changed
- Micro breaks open their window the moment they are due - the invisible toast-prompt phase is gone (rest/daily keep their prompts).
- Breaks are just the countdown, controls and practice launch actions; the old Exercises settings row and tray entry are gone.
- Idle memory: source fonts now rasterize once each at the DPI-scaled base size (plus one lazily built tier for large text) instead of caching up to eight per-size rasterizations, and a burst of new glyphs re-rasterizes at most once per frame per font; language-picker fallback fonts seed ASCII only and grow on demand (kryon `ui_text` change).
- The process no longer links GTK: the system theme reads the desktop's real palette from the theme's gtk.css (kryon `system_theme`), file dialogs shell out to zenity/kdialog/yad (kryon's default backend order), and the GTK tray backend resolves libgtk-3 through kryon's runtime loader only when the tray actually starts. `INBE_NO_TRAY=1` skips the tray entirely (idle RSS drops from ~132 MB to ~103 MB; with the tray it is ~126 MB).
- glibc malloc arenas are capped at four (the app runs ~19 threads; the default ceiling let per-thread arenas inflate idle RSS).
- `KRYON_MEM_DEBUG=1` prints RSS/arena snapshots at startup and steady state (`KryonMemReport`), plus per-font rasterization stats (`UIFontMemoryReport`).
- Vendored Kryon bumped to master (ui_window center/drag/right-click/click-position, per-window XImage buffers, X11 `Time` layout fix; system_theme gtk.css palette).

### Fixed
- Android updates can once again be delivered through F-Droid.
- Restored 32-bit Windows downloads.
- Clicks on extra OS windows (HUD, break window) register correctly: the X11 `Time` field in the event stand-in had the wrong width, shifting button/position reads (right-click and buttons appeared dead).
- Extra OS windows no longer corrupt the heap when two windows of different sizes alternate (per-window XImage buffers).
- The Breaks entry shows in the settings sidebar on desktop again (`#if DESKTOP` resolved against an undefined constant, compiling the mobile branch everywhere).

## [1.9.0] - 2026-08-15
### Added
- Break reminders, Workrave-style: micro, rest and daily break timers with statistics and a desktop timer HUD that lives as a real OS window next to the app (desktop only, off by default, with its own settings tab).
- A dedicated Notifications settings tab. Push delivery uses UnifiedPush (no Google services): "Set up push" opens an in-app picker that lists installed distributor apps with their name and icon and registers with the one you pick; the status line reports the real registration state.
- Reminders are an editable list: add as many as you want, each with a practice dropdown (Wim Hof, Meditation, Sun Salutation), a [-] time [+] stepper, an on/off toggle and delete. Ships with one enabled Wim-Hof 08:00 reminder.
- A notification when new friend requests arrive over social sync (toggleable, on by default).
- Screenshot scenes for the first-run guide and the notifications settings, for regression coverage.

### Changed
- The app is built through the Kir-only k2c pipeline end to end; the legacy kc path and the orphaned wasm4/uxn experimental backends are gone.
- The 2,400-line app.c is split into focused modules (app_audio, app_fonts, app_web_bridge) and the simple screen dispatch is table-driven.
- Material theme is the default everywhere.
- The mobile nav sidebar no longer lists the desktop-only Breaks entry, and its scroll area is sized to the real content height so every entry is reachable on small screens.
- In-practice completion notifications are always on; the redundant "session complete" setting was removed.
- Vendored Kryon bumped through the notification, UIWindow and guide fixes.

### Fixed
- Settings silently stopped persisting across reloads on web (and could drop settings on any platform once enough keys existed): the settings load cache was a fixed 192-entry array that silently discarded entries past the cap, and the notification-era keys pushed the setting count over it. The cache now grows dynamically and logs if its allocation ever fails.
- First-run guide misalignment on small screens: the highlight anchors now come from the rectangles the draw code actually renders, the practice home reserves the exact space below its card (so it no longer flips into scroll mode when everything fits), the guide never starts on the welcome screen, the Android back key closes it, and its progress persists so it does not return after quitting mid-tour.
- "Set up push" did nothing: the UnifiedPush configuration ran via JNI on the native render thread, which has no Looper, and the resulting exception aborted registration before it started. It now runs on the UI thread.
- The reminder time is exactly centered between the - and + buttons and vertically aligned with them.
- Fresh installs now load the default reminder list (the "no saved list" sentinel was being clamped to an empty list).
- Android, web and CI build breaks from the Kryon bumps (ui_window NULL on Android, physics exclusion for web, Firefox smoke test under software GL).

## [1.8.23] - 2026-08-13
### Fixed
- Properly fixed accented characters (ä ö ü ß é ñ č etc.) typed into text fields rendering in a different, broken font. The active UI font is now dynamic in kryon and renders every glyph its file contains in its own typeface, instead of the brittle per-locale codepoint set that missed any character not present in the current locale's file. (1.8.20 only regenerated the font subset; this is the root-cause fix in kryon.)
### Changed
- Bumped the vendored Kryon pointer, and excluded Kryon's 2D physics (Box2D) sources from the Android build (inbe is UI-only) so the APK builds cleanly after the bump.

## [1.8.22] - 2026-08-12
### Fixed
- Fixed a ghost-click bug when closing the sidebar by swiping left on mobile: the pointer release bled through to the newly-shown screen, triggering a stray click on whatever nav item or button was under the release point (e.g. opening About). The release is now consumed before the screen switch.
- Fixed sidebar navigation returning to the wrong screen: closing the sidebar now remembers and returns to the screen it was opened from, and the return-on-back flag is properly cleared on re-open so it can't loop.

## [1.8.21] - 2026-08-12
### Fixed
- Fixed text corruption and overflow at high UI scale: font-shrink loops in the habits weekly view and WHM progressive-speed editor stepped or compared against scaled pixel values instead of logical font sizes, causing text to shrink too fast or never shrink. Title bars, toasts, and empty text fields now use the scaled line height for vertical centering and container sizing.

## [1.8.20] - 2026-08-12
### Fixed
- Fixed Android default scaling being too small by using the best available DPI estimate (maximum of viewport ratio, device density, and window scale) instead of device density alone, which under-scaled on tall screens.
- Regenerated the Latin font subset to include accented characters (ä ö ü ß é ñ č etc.) so German, French, Spanish, Czech and other Latin-script languages no longer fall back to a visually different system font.
- Removed per-frame DPI scale log spam from the embed draw path.
- Fixed the CI release build by upstreaming the SetUIDeviceDensity hook and other kryon fixes that were only present as uncommitted vendor working-tree edits.

## [1.8.19] - 2026-08-11
### Added
- Added a user-facing Scale factor control in Appearance settings, with a slider plus minus/plus steppers, that rescales the whole UI live on top of the device DPI. Shows the effective scale (e.g. 2.0x) and supports shrinking below the default.

### Changed
- Bumped practice screen metadata/subtitle, statistics metric labels, and About version text to the regular font tier so they stay readable at high scale.
- Made the per-practice music track setting keys data-driven so future practices persist automatically, and derived the practice music enable mask from the track selection to prevent drift.
- Updated Kryon Slider widget to allow a caller-supplied value text (e.g. "1.8x") and bumped the vendored Kryon pointer.

## [1.8.18] - 2026-08-10
### Changed
- Fixed Android audio/music import failing with "unsupported audio format": the file picker now preserves the original filename and a correct extension derived from the picked file's MIME type, instead of copying to an extension-less cache path.
- Fixed long custom music titles overlapping the play/pause and remove buttons in Audio settings by fitting them with an ellipsis.
- Moved background music selection out of per-practice customization and into Audio settings, with one track dropdown per practice (Wim Hof, Meditation, Sun Salutation), each defaulting to "None" except Meditation.
- Added a download/redownload button and progress indicator for the bundled meditation music pack directly in Audio settings.
- Showed the "Music by Elijah_K." attribution under a practice's track dropdown only when a bundled track requiring attribution is selected.

## [1.8.17] - 2026-08-10
### Changed
- Updated the WHM tutorial hold preview to use the same progress circle rendering as practice sessions.
- Fixed manual tutorial navigation arrows to use the centered left and right icons.
- Fixed habit edit Save so it returns directly to the habits overview, with a smaller Delete action for existing habits.
- Updated Kryon to allow apps to disable automatic default font loading during UI initialization.

## [1.8.16] - 2026-08-10
### Changed
- Fixed first-run guide overlay alignment under the Material theme by using style-aware tab and bottom navigation measurements.
- Fixed Audio settings scroll height calculation so the page sizes to the actual custom sound, music, output, and import controls.
- Restored Android 6/API 23 native launch compatibility by extracting packaged JNI libraries for older devices.
- Updated Kryon to the canonical widget API and refreshed the vendored Kryon pointer.

## [1.8.15] - 2026-08-09
### Changed
- Updated Kryon to the clean Kryon-owned app API and Material toggle rendering.
- Improved Material spacing in settings toggle rows.
- Updated Habits overview, calendar day cells, and weekly rows to use Material-friendly rounded controls.
- Disabled app audio initialization while running inside Kryon preview.

## [1.8.14] - 2026-08-06
### Changed
- Updated Kryon to the retro-only widget runtime while style selection is paused.
- Fixed deferred dropdown overlays so Inbe dropdown menus open above later controls.
- Restored practice carousel left/right navigation and kept session title bars using close buttons.
- Removed the app-level Animations setting and transition preference storage.

## [1.8.13] - 2026-08-05
### Changed
- Split cue and music volume controls so short practice cues stay on `sound_volume` while streamed meditation music uses the new persisted `music_volume` setting.
- Added an optional WHM retention 30-second marker, defaulting off, with controls in the WHM practice session settings.
- Moved background playback into Device settings and removed the standalone global Session settings tab.
- Updated practice music/settings UI and importable settings to include the new audio preferences, including a cue-volume test button.

## [1.8.12] - 2026-07-29
### Changed
- Fixed the Wim Hof between-round countdown: round 0 always counts down from 3 (the intentional 3-2-1), and rounds 1+ now honor the user's configured "Pause after round" setting. The breath engine now owns the full session state machine, so auto-play and manual round-advance share one path and final-round results are always persisted.
- Added desktop keyboard shortcuts for quitting the app: `Ctrl+Q` quits from any screen, and `Esc` quits when idle on the home screen (deeper screens keep their existing Esc behavior). On tray-enabled builds these go through the keep-running/quit prompt; without a tray they exit immediately, matching the window close button.
- Enabled WAL mode for app storage to improve database concurrency and read/write throughput.

## [1.8.11] - 2026-07-27
### Changed
- Reduced bundled font size by switching shipped UI fonts to Kryon-generated Noto subsets.
- Added Android system font fallback for arbitrary user-entered text while keeping embedded subsets for app UI and non-Android builds.
- Updated Kryon to provide shared font subsetting tooling and dynamic font fallback loading for downstream apps.

## [1.8.10] - 2026-07-26
### Changed
- Migrated `src/storage/import.c` to Kry (`import.kry`, transpiled to `import_impl.c`), following the established `db.kry` pattern; the hand-written `import.h` remains the public contract.
- Bumped the Kryon vendor to `22afa31` plus a one-line fix (`c26b7ec` on the `fix/platform-thread-stddef` branch) adding `#include <stddef.h>` to `platform_thread.c` so the web build can resolve `NULL`. The bump brings persistent text-input focus, a minimal Kry language (sugar verbs removed), and the new `WidgetButton` UI widget used by the practice screen.
- Fixed the web/emscripten build: `src/storage/sync_account.kry` now imports `<emscripten.h>` for its `#intrinsic "web"` declaration (which expands to `EM_ASM_INT`), matching the other two files using that intrinsic. This had broken the web build since the original Kry migration.
- Reworked the desktop close behavior: raylib's built-in ESC-to-exit is now disabled on native/desktop (ESC is handled per-screen, and close goes through our own keep-running/quit prompt when a tray is present); without a tray the window close button quits immediately.
- Habits editor: added description scroll state so long descriptions scroll correctly.
- Renamed a shadowed `text` parameter in `copy_text_checked` to `input` for clarity (meditation music path).
- Various screen and settings UI refinements across habits edit, pet, practice, profile, language, manual, and settings screens.
- Added `.zcode` to `.gitignore`.

### Note
- Meditation audio asset refresh is held back from this release (requires `git-lfs` to be installed locally before committing); will ship in a follow-up.

## [1.8.9] - 2026-07-17
### Changed
- Fixed Android native builds by embedding the current Noto font sources instead of stale generated `assets/fonts/ui.*` files.
- Fixed Android UI font loading by enabling TTF/OTF support in the Android raylib build.
- Updated sun-salutation assets to use pose sheets while keeping the figure setting focused on the man sequence for now.
- Improved release packaging automation, Linux package targets, and store metadata.

## [1.8.8] - 2026-07-13
### Changed
- Updated Flint icon integration to use categorized sprite sheets for app UI, language, payments, platforms, tiles, and profile pictures.
- Updated Inbe to use the new Flint icon categories and removed legacy eye icon usage.
- Fixed profile picture picker selection so it closes the picker, keeps the sidebar open, and does not click through to sidebar links.

## [1.8.7] - 2026-07-12
### Changed
- Fixed Firefox web persistence, mobile habit deletion, and customizable nav tap handling.
- Added a blank-home easter egg screen and updated embedded asset lists.
- Updated release and store packaging automation.

## [1.8.6] - 2026-07-11
### Changed
- Added Firefox add-on packaging, release metadata updates, and CI/release automation.
- Improved web audio asset validation and Firefox/LibreWolf smoke testing.
- Fixed stale screen-local modal state so hidden modals cannot keep input captured after navigation.

## [1.8.5] - 2026-07-11
### Changed
- Updated Flint to improve file dialogs, cursor behavior, focus reset, icon slider popups, and shared raylib build locking.
- Smoothed WHM breath and recovery countdown progress so the ring advances steadily during each breath and countdown.
- Improved session controls, release-store publishing files, and build packaging metadata.

## [1.8.4] - 2026-07-11
### Changed
- Reworked Profile configuration navigation to use a full-width dropdown instead of the tab bar.
- Updated sidebar return behavior for Profile and Settings flows.
- Updated Flint profile widgets and profile picture assets, including sidebar profile image sizing and picker scrolling.

## [1.8.3] - 2026-07-10
### Changed
- Improved ui in practice screen

## [1.8.2] - 2026-07-09
### Changed
- improved desktop experience
- add system themes

## [1.8.1] - 2026-07-03
### Fixed
- storage settings for android 17+

## [1.8.0] - 2026-07-02
### Changed
- upgrade to sync protocol v3
- ui fixes

## [1.7.12] - 2026-07-01
### Changed
- fix web
- deduplicate code

## [1.7.11] - 2026-07-01
### Addded
- add more banners

## [1.7.10] - 2026-07-01
### Changed
- updated whm banner

## [1.7.9] - 2026-07-01
### Fixed
- improve sync review

## [1.7.8] - 2026-07-01
### Changed
- Redesign the Practice home screen around carousel-style practice cards with explicit start, manual, configure, and music actions.
- Move meditation music configuration into a shared practice music panel with per-practice enablement and track selection.

## [1.7.7] - 2026-07-01
### Changed
- Move habit tracking overview out of Profile and into the Habits tab with direct day toggles, reorder controls, and local view persistence.
- Rework Settings into an overview page with section title bars and shared return/title bar UI.

## [1.7.6] - 2026-06-30
### Added
- habit overview

## [1.7.5] - 2026-06-29
### Fixed
- Fix Android 15 relaunch freeze.
- Code cleanup

## [1.7.4] - 2026-06-29
### Fixed
- Clean up practice stats, friend removal, sync review, and Android inset handling.

## [1.7.3] - 2026-06-29
### Fixed
- bottom inset in practice

### Changed
- Improve habit management

## [1.7.2] - 2026-06-29
### Added
- Add local `make install` target.
- Add Profile controls for habit ordering and practice visibility.

### Changed
- Move sync status into the Data view and simplify the habits add option.
- Clean up the README.

## [1.7.1] - 2026-06-28
### Changed
- Move shared Lyra sync protocol code into Flint and simplify Inbe sync client wiring.

## [1.7.0] - 2026-06-28
### Changed
- Rework Android safe-area handling to use one native inset path with stable bottom navigation spacing.
- Move leaderboard stats to synced source data, with local current-user rows shown immediately.

### Fixed
- Fix profile/friend sync freshness, leaderboard empty states, modal input capture, pet asset embedding, and wrapped text previews.

## [1.6.6] - 2026-06-28
### Changed
- updated the practice screen ui/ux

## [1.6.5] - 2026-06-28
### Fixed
- Repair habit-day sync for zero-count completions.
- Require liboqs at build time for every sync-enabled target.

## [1.6.4] - 2026-06-27
### Changed
- Move meditation duration selection into practice configuration with custom time support.
- Add centered in-session meditation add-time controls.
- Use Flint-managed liboqs, LibreSSL, and curl build paths.

### Fixed
- Fix Android native build to use Flint's liboqs submodule.

## [1.6.3] - 2026-06-27
### Changed
- Improve theme, habit, and localization UI polish

## [1.6.2] - 2026-06-27
### Changed
- Improve sun salutation

## [1.6.1] - 2026-06-27
### Changed
- Improved notification in session
- Standardized settings screen1

## [1.6.0] - 2026-06-26
### Added
- Sun Salutation practice with Yoga habit sync support.

### Changed
- Improve sync reliability and review handling.

## [1.5.9] - 2026-06-26
### Fixed
- Android session notification and wakelock for screen-locked playback

## [1.5.8] - 2026-06-25
### Fixed
- Background play for meditation practice

## [1.5.7] - 2026-06-25
- Fix test music

## [1.5.6] - 2026-06-24
### Fixed
- Modal button issue

## [1.5.5] - 2026-06-24
### Fixed
- modal capture bug
- fix sync diff

## [1.5.4] - 2026-06-24
### Changed
- Use Flint-managed modal handling so modal dialogs block background input consistently.
- Add optional sync account aliases, with compact public ID display and full ID reveal modal.
- Make sync state tracking more robust with snapshot hash checks and review flow for unresolved differences.
- Use Flint's built-in font chopping pipeline and verify multilingual locale glyph coverage.

## [1.5.3] - 2026-06-23
### Fixed
- modal issues

## [1.5.2] - 2026-06-23
### Changed
- let you disable screen transitions
- added theme modal

## [1.5.1] - 2026-06-22
### Fixed
- icon scaling
- fix inset bug
### Added
- toggle background music

## [1.5.0] - 2026-06-22
### Changed
- New logo
- improve tabbar ui
### Fixed
- sync issues

## [1.4.11] - 2026-06-21
### Added
- tab bar mode for habits and exercises
### Changed
- fix ut click file

## [1.4.10] - 2026-06-21
### Added
- Added guide to habits page
### Changed
- fix orientation issues

## [1.4.9] - 2026-06-21
### Fixed
- Fix Practice startup, manual navigation, configuration scrolling, and sync backfill issues.
- Add skip feature to on screen guide

## [1.4.8] - 2026-06-21
### Changed
- Fixed start screen
- Fixed schema on first sync

## [1.4.7] - 2026-06-21
### Changed
- Rework Practice into Manual, start, and configuration tabs with a new localized first-run guide.
- Simplify Meditation's manual to one page and make bottom navigation more compact.

## [1.4.6] - 2026-06-20
### Changed
- Move habit weekly, monthly, statistics, and edit views into icon tabs under the habit selector.
- Improve Flint form, modal, tab, and scrollbar widgets for measured layouts and cleaner scrolling.

### Fixed
- Prevent habit info modal text from overlapping the OK button.

## [1.4.5] - 2026-06-20
### Changed
- Fix spacing issues and translations

## [1.4.4] - 2026-06-20
### Added
- Add Russian localization.
- Add a habit stats view with streak, recent activity, weekday, and linked-practice diagrams.
- Add optional in-session volume controls, hidden by default.
- Add Mint and Cobalt themes.

### Changed
- Use one canonical pixel font atlas with Flint-managed DPI scaling and cleaner title sizing.
- Simplify habit counting so multiple counts are opt-in and independent of linked practices.
- Improve habit weekly/calendar spacing, mobile calendar touch feedback, and theme picker ordering.
- Reorganize repeated screen UI into reusable Flint helpers.

### Fixed
- Build the Ubuntu Touch Click package with the OpenStore package id
- Refactor code base
- Sync habit multiple-count settings correctly across clients and preserve queued local habit edits.
- Preserve linked session day behavior while hiding redundant count badges.

## [1.4.3] - 2026-06-20
### Fixed
- Refresh expired native sync auth tokens before sending queued changes.
- Require first-time meditation users to continue through the tutorial before starting.

## [1.4.2] - 2026-06-20
### Fixed
- Improve sync auth, websocket reconnects, and queued habit/session updates.
- Reduce SQLite-related UI flicker and speed up bulk import sync queueing.
- Fixed dropdown menus so temporary option lists cannot crash theme/device selection.
- Fixed Linux test and release builds to link against the vendored curl library path.

## [1.4.1] - 2026-06-19
### Changed
- Improve account management

## [1.4.0] - 2026-06-19
### Added
- optional sync client, offline account creation
- simplify tutorial

## [1.3.6] - 2026-06-18
### Fixed
- Fixed Tickmate `.db` imports so zero-based months map correctly and long habit histories load without dropping later dates.

## [1.3.5] - 2026-06-18
### Fixed
- Improved Android data import for `.db` backups, weekly habit rows, and import conflict handling.

## [1.3.4] - 2026-06-18
### Changed
- Reorganized WHM and Meditation into practice-owned modules for cleaner code boundaries.
- Split the meditation manual into an image intro page and a shorter music/gong setup page.
- Expanded release automation to build Web, Linux AppImage, Windows, APK, and AAB artifacts after tests pass.

## [1.3.3] - 2026-06-17
### Fixed
- Import now restores habits, habit sync settings, and optionally app settings from Inbe SQLite exports.

## [1.3.2] - 2026-06-17
### Fixed
- Unified scroll containers so content stays out of scrollbar tracks and scroll positions clamp cleanly at the bottom.
- Android meditation audio downloads now show a localized network-permission/connectivity modal when the host cannot be resolved.
- Windows builds now support runtime meditation audio downloads.

## [1.3.1] - 2026-06-17
### Fixed
- Fixed Android orientation resizing and habit import merging by name.

## [1.3.0] - 2026-06-14
### Added
- Implemented 1-bit habit tracker synced with practice data
- Habit editing, custom colors, sync options, and deletion.
- Add monochrome theme
- Add simple meditation exercise with background music

## [1.2.6] - 2026-06-12
### Fixed
- Import now replaces only matching session files from the ZIP and never removes local sessions missing from the import.
- Fixed web scaling behavior.

## [1.2.5] - 2026-06-12
### Added
- BTC address for donations

## [1.2.4] - 2026-06-11
### Fixed
- Android sessions continue correctly when the notification shade causes focus loss with background playback enabled.
- Android safe-area insets now offset the viewport at the top instead of creating bottom-only padding.
- Progressive start speed defaults to 3, normal speed defaults to 6, and the start speed editor preview animates at the exact selected speed.
- Dropdown menu text is clipped cleanly while scrolling.

## [1.2.3] - 2026-06-10
### Fixed
- History editing now scrolls to the active field once and keeps 16px Unifont row text aligned without clipping.

## [1.2.2] - 2026-06-10
### Fixed
- Android touch targets now align correctly on devices with navigation bar window insets.

## [1.2.1] - 2026-06-10
### Added
- Breath hold display mode setting with circle progress or stopwatch display
- Slower speed scale and progressive start speed control

## [1.2.0] - 2026-06-08
### Added
- Flint-based UI and theme system
- Session volume slider with immediate persistence
- Additional language support: Czech (Čeština), Indonesian (Bahasa Indonesia), Japanese (日本語), Korean (한국어), and Chinese (中文)
- Proper font glyphs
- File picker for import

## [1.1.9] - 2026-06-04
### Added
- Hierarchical settings organization with 3 main categories
- Category selection screen with card-based navigation
- Back button for hierarchical navigation
### Fixed
- Settings navigation state and Android back button behavior

## [1.1.8] - 2026-06-01
### Added
- Editable history days with pencil actions for sessions and rounds
- Inline history editing for session time and round seconds with cursor movement, click-to-position, validation, and save action
- Confirmation modal before deleting history sessions or rounds
- Sound settings page and optional advanced session controls setting
### Fixed
- Incomplete or zero-second rounds are discarded instead of being saved or shown in results
- History edit view no longer shows average time on session rows
- Tutorial and navigation buttons resize more reliably across narrow viewports
- Reduced excessive page side padding and improved small-screen layout behavior

## [1.1.7] - 2026-05-31
### Added
- First-run language picker and in-app language switching
- Spanish, French, and Portuguese translations
- Localized Android/F-Droid metadata for German, Spanish, French, and Portuguese
- Explicit Save Results and Discard actions on the results screen
### Fixed
- Language dropdown now renders above other controls
- Tutorial blank lines now render correctly from locale files
- Preview breathing circle now reflects the selected speed directly
- History round details now appear directly under the selected session
- Removed confusing delete button from history session rows

## [1.1.6] - 2026-05-30
### Added
- Background meditation timer - sessions continue when screen is off
- "Play in background" toggle in breathing settings (Android only)
- Android wake lock support with user control
- Background sound playback
### Fixed
- Meditation pausing when screen turns off
- Thread synchronization issues between main loop and background timer
- Toggle button now uses theme colors instead of hardcoded colors

## [1.1.5] - 2026-05-29
### Fixed
- Results page layout improvements:
  - Consistent side padding (32px) across all pages
  - Increased spacing between average time and round times
  - Left-aligned round times for better readability
  - Fixed scrollbar appearing prematurely (corrected height calculations)
  - Accurate content height measurements for better scroll behavior
- Dropdown menu hover highlighting no longer clipped at bottom edge
- Text layout height calculation now matches actual rendered height
- Tutorial page content height calculations fixed (no more premature scrollbars)

## [1.1.4] - 2026-05-29
### Added
- Proper text reflow with word wrapping
### Fixed
- GitHub releases and F-Droid builds now include all assets

## [1.1.3] - 2026-05-29
### Fixed
- Icon button fallback system - buttons now render with procedural graphics when asset images fail to load (prevents empty buttons on devices with asset loading issues)
- Added UIIconType system for icon identification and fallback rendering
- Updated all icon button functions to support fallback graphics (ui_draw_icon_btn, ui_draw_icon_btn_padded, ui_draw_icon_link, ui_draw_nav_button, ui_draw_nav_button_expand)

## [1.1.2] - 2026-05-29
### Fixed
- Data storage location
- Punch hole spacing
- Crashes on newer devices

## [1.1.1] - 2026-05-28
### Fixed
- Slider focus now properly releases when mouse button is released (prevented adjusting sliders when clicking outside)

## [1.1.0] - 2026-05-28
### Added
- Tiny version bump
### Fixed
- Changelog extraction now correctly populates fastlane metadata

## [1.0.9] - 2026-05-28
### Added
- Android share sheet for data export (native Intent integration)
- Direct sharing to Telegram, Downloads, or any app that handles ZIP files
- FileProvider support for secure file sharing on Android 7.0+
### Fixed
- ZIP export now uses native Android share sheet instead of saving to private storage
- JNI class loading fix for ShareHelper on native threads

## [1.0.8] - 2026-05-28
### Added
- Android back button support with screen-aware behavior
- Confirmation modal when exiting active sessions (Save & Exit, Discard, or Cancel)
- Session data preservation: completed rounds can be saved before exiting
### Fixed
- Modal text word wrap to handle last word correctly
- Back button closes modal (cancel action) when pressed during confirmation

## [1.0.7] - 2026-05-27
### Added
- F-Droid metadata (screenshots, feature graphic, icon)
- Automatic version tag generation for releases
- Fastlane changelog integration

## [1.0.6] - 2026-05-27
### Fixed
- Bell now plays before the last breath (at maxbreaths - 1) instead of after
- Session history not loading and potential segfault due to path buffer overflow (increased HISTORY_PATH_SIZE from 96 to 256)
- Tutorial text clarified to explicitly mention Wim Hof Method

## [1.0.5] - 2026-05-27
### Added
- Theme system with 8 color themes (Forest, Ocean, Sky, Sunset, Lavender - each with light/dark variants)
- Settings dropdown menu for easier navigation
- Improved fullscreen mode with better DPI scaling
### Fixed
- Touch input scaling for dropdown menus and toggle switches
- Tab bar positioning on Android (now accounts for system navbar)
- Removed toggle switch circle indicator for cleaner UI

## [1.0.4] - 2026-05-26
### Added
- Centralized icon size management system (SMALL, MEDIUM, LARGE)
- Standardized icon button functions for consistent sizing
### Fixed
- Improved accessibility with larger icons for older users (+25-37%)
- DPI scaling for all button padding and bevel borders on mobile
- X button positioning and scaling on high DPI screens
- Button dimensions and icon centering across all screens
- Missing icons (telegram, globe, stripe, monero, home, trash) in WebAssembly build

## [1.0.3] - 2026-05-26
### Fixed
- Improved DPI scaling for scrollbars (width and thumb height now scale properly)
- Fixed scrollbar not appearing on tall viewports/settings screens (content height now scales correctly)
- Fixed X icon too small on mobile (increased max size from 18px to 28px for better touch targets)
- Improved scrollbar thumb touch hit area for easier grabbing
- Fixed missing breath sounds during recovery phase (breath in at start, breath out after 15-second hold)
### Added
- Added external links in settings (Telegram, Website, Monero, Stripe donation)
- Added content-area drag scrolling for mobile (click and drag anywhere to scroll)

## [1.0.2] - 2026-05-26
### Fixed
- Fixed "Starting in" countdown text positioning (now displays above circle)
- Fixed first round to always use 3-second countdown regardless of settings
- Fixed slider knob vertical centering (DPI scaling issue)
- Fixed slider touch hit area scaling for better mobile interaction
- Fixed speed meter position in tutorial (removed double DPI scaling)
- Fixed results screen DPI scaling for consistent appearance

## [1.0.1] - 2026-05-26
### Fixed
- Fixed WebAssembly local storage persistence
- Updated Android target SDK version

## [1.0.0] - 2026-05-25
### Added
- Initial release
- Breathing exercise tutorial with 5 steps
- Configurable settings: speed (1-9), rounds (1-10), breaths (15-80), pause duration (0-30s)
- Session history tracking and statistics
- Support for Linux, Windows, Android, and WebAssembly platforms
