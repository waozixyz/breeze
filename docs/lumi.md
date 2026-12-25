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
- To enable AI replies for unrecognized conversation, open the wrench, supply
  a compatible provider, review what will be sent and agree. A request carries
  up to four messages. Going offline clears the in-memory key. Recognized app
  actions stay local even when the operation fails.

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
are still missing. The current provider option does not include the original
[hosted service](https://git.waozi.xyz/waozi/breeze/src/commit/454a9e19ad115502c2e8f6bf407e7af1edd73cfe/src/apps/lumi_connection.zi),
Telegram, feedback submission, online tool results or reply notifications.

Profile → About → Report a bug via Lumi opens `https://t.me/inlumi_bot`
without attaching any app data. Send `/support` in a private chat to review
what the maintainer and AI provider receive. Send `/support begin` to agree,
then describe the bug. Send `/end` to stop sharing. Reports already submitted
remain saved. Studio imports require the feedback worker to be enabled.
