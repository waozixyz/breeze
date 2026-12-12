# Lumi in Breeze

The Lumi tab currently searches app names. In [the tab](lumi.tsx), typing
filters `appSections` and Enter opens the first result. The field has no Send
action. [Profile](profile.tsx) supplies only a locale and a callback for
replaying the guide. The [shared Lumi package](https://git.waozi.xyz/waozi/lumi/src/commit/a061775cf02b6d29fe2bfb1e1563c20012ace77e/zx-package.json)
exports the tour, spotlight view and translations. It has no conversation API.
The guide and Apps search can stay independent of the assistant.

## What the original did

The [original phone screenshot](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/fastlane/metadata/android/en-US/images/phoneScreenshots/02-lumi-customize.png)
shows the messages `theme forest` and `/dark`, each followed by a reply. The
composer sits above the bottom bar. The title bar contains connection and
settings controls.

The original [conversation code](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/apps/lumi/src/native/lumi.zi)
handled the conversation locally and asked Breeze to carry out specific actions.
For example, **Complete habit** asked which habit to mark. The next message
selected a habit or cancelled the request. Breeze checked the selected account,
performed the action and returned the outcome. A request it understood but
couldn't carry out stayed local.

| Area | Behavior missing from the current tab |
| --- | --- |
| [Conversation](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/apps/lumi/src/ui/lumi_view_ui.tsx) | The mascot, greeting, scrollable messages, message selection, typing indicator, command suggestions and multiline composer with Send. |
| [History](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/src/apps/lumi_store.zi) | Per-user messages, 20 at a time, with older messages loaded on scroll. The Breeze importer reads `lumi_guides_seen` but does not import `cell.lumi.message.*`. A missing conversation in the new app says nothing about whether the original records still exist. |
| [App actions](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/src/screens/lumi_screen.zi) | Add, complete and reopen tasks, update habits, write Diary entries, start specific practices, change appearance and ask for clarification. Habit deletion and feedback submission have separate confirmation steps. |
| [Progress](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/src/apps/lumi_progress.zi) | `/progress habits 7` and similar requests produce charts from the selected user's recorded data, including linked sessions. |
| [Connection](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/src/apps/lumi_connection.zi) | Local conversation works offline. Online use has an agreement, a switch, and settings for the Breeze service or a user-chosen provider. The chosen provider and its credentials stay on the device. |
| [Replies](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/src/apps/lumi_online.zi) | Requests that local commands cannot interpret can go online after agreement. Replies can carry tool results and reviewed feedback. Unseen new replies can trigger a notification. The original also handled connected private Telegram conversations. |

## Integration boundary

The reusable Lumi app should own the chat view, conversation state, command
interpretation and pending choices. Breeze should supply the active account,
message store and only the actions supported by its embedded apps. A reply
claiming success needs the result of the app's own operation. Navigating to a
page cannot establish that a task was saved or a habit completed.

A useful end-to-end check starts offline with two accounts. Complete a habit
from chat, check the same day in Habits, then reopen Lumi and check the saved
exchange. Switch accounts halfway through a follow-up and verify that neither
the draft nor the pending operation crosses accounts. Cancel a deletion and
check that the habit survives. Compare a seven-day progress card with the
history shown by Habits, including a day with a linked practice.
