# Lumi in Breeze

The [Lumi tab](../src/shell/lumi.tsx) embeds the same conversation as standalone Lumi.
It opens directly in chat. [Apps](../src/navigation/launcher.tsx) owns launcher search. The
[spotlight guide](../src/shell/guide.tsx) remains a separate module for onboarding and replay.

## Using chat

- Try `hello`, `/help`, `theme forest`, `/dark` or `open diary` offline.
  The appearance commands change the conversation palette.
- `Start meditation` starts the embedded timer. Other local patterns cover
  WHM, Sun Salutation, breathing patterns and Tai Chi.
- `Add todo Read`, `Complete todo Read` and `Reopen todo Read` use the selected
  list and wait for its document write. An ambiguous title needs clarification.
- `Complete habit` lists eligible habits. Reply with one name or `/cancel`.
  A check-in uses the active Habits session and its own persistence rules.
- Lumi keeps chat history for the selected account. It reads the latest 20
  messages on entry and loads older messages on request.
- To use Lumi online, open the wrench, review the privacy details and agree.
  Guests can chat without signing in. A device-local guest ID tracks the daily allowance.
  The account server receives up to four chat messages. Its model can request
  saved habits, check-ins, lists, practice history and diary entries
  for the current account. Tool results stay out of saved chat history.
  Earlier chat-only approval requires a new decision. Switching offline
  cancels pending reads.
- In Profile → About, open Report a bug via Lumi to type a report. Lumi can also
  open a draft from chat. Review the text and press Send to submit through your
  account. Breeze confirms delivery when the server returns the report ID.
  An unconfirmed send keeps the draft and uses the same ID on retry.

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

## Remaining differences

The original [history store](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/src/apps/lumi_store.zi)
uses `cell.lumi.message.*`. The importer does not migrate those messages yet.
The original [action handlers](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/src/screens/lumi_screen.zi)
also supported Diary writes, habit deletion with confirmation and changes to
appearance throughout Breeze. [Progress charts](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/src/apps/lumi_progress.zi)
are still missing, as are developer reply notifications.

Under **Profile → About**, **Lumi on Telegram** explains the bot’s commands.
**Open Telegram** opens `https://t.me/inlumi_bot` without attaching app data or
sending a message. Send `/help` in the chat to see commands and examples.
