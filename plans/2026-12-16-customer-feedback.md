# Customer feedback: account setup and breathing patterns

Owner requested actual fixes and a short, informal German reply in Kate. No release or installation requested.

## Implemented

- Practice 7cbf5cf3 renames the heading to the general breathing-pattern name in all ten locales. 1d85e2ff shares inhale/exhale minimum 1 s and hold minimum 0 s across both editors, corrects imported invalid values when starting, and explains automatic saving in all ten locales. Existing controls already change by one second.
- Entity aba0a31 adds the signed-out Dew explanation and direct account creation confirmation, reactive translations and nested page header. d2d1a5f adds optional embedded Dew controls, service pumping and Back handling. 02ceb59 keeps the Breeze integration focused on Dew without enabling social panels.
- Breeze 2e21612fe enables these existing shared Dew controls in its cached profile. This fixes the actual missing entry: previously Breeze embedded only NativeProfileScreen, while Dew was in the hosted GamePanels composition. A present Play Billing provider retains its store flow even if it reports an error.
- Lumi decb295 explains provider URL/key/model setup separately from the app account and Dew in all ten locales.
- Breeze dependency pins target Practice 1d85e2ff, Entity 02ceb59 and Lumi decb295. Canonical SDK update completed successfully. Portable app.zx and web builds passed; these pins include the first breathing/account fixes, with follow-up integration still pending.

- The profile launcher now has an outlined button, visible localized label and a 44 px minimum touch target. Guest Apps is developer-only: native explicit flags, Android debug asset marker, no normal startup catalog request or normal launcher entry.

## Local evidence

- Current Breeze native build passed; web builds and source check passed.
- Actual embedded Dew browser flow passed: signed-out CTA, confirmation and creation of a fresh local test account, copying the complete public ID, reactive German translations, direct buy form, Back/Escape and existing appearance/achievements at mobile and wide widths. External requests were blocked; no payment was made. Script /tmp/breeze-dew-feedback-check.cjs.
- Actual embedded breathing browser test passed: one-second increments, inhale minimum 1 s, custom 7 s value survives switching presets and a full Chromium process restart, save hint visible, mobile/wide views. Script /tmp/breeze-pattern-feedback-check.cjs.
- Lumi web build and fresh browser setup passed: provider setup explanation and local online configuration without an app account. No remote inference was sent. Script /tmp/breeze-lumi-feedback-check.cjs.

- Current private browser flow passed after the profile/debug changes: labelled outlined Profile fits at 320/390/1280 px; no guest tile/catalog fetch; account creation/public ID and original controls remain usable. Native debug feature probe passed normal off, explicit debug on, test automation on, explicit zero off, Android without packaged marker off. Android build script syntax checked; no device install claimed. Temporary native probe source removed. Portable app.zx build passed.

## Remaining uncertainty

The customer's original Indra Base account error has not been reproduced. Customer version, platform, public account ID and exact error are unknown. Current Lumi uses explicitly configured providers independently of app account/Dew; explanatory text does not prove that an older customer backend issue is fixed. The German draft requests those details and distinguishes development changes from the published build.

Owner subsequently requested full breathing-flow verification, three payment-method tabs with real direct Bitcoin deposits and independent server BTC pricing. Existing helpers implement the Practice runner/results follow-up, shared Entity payment UI/client and mesh-server BTC pricing/wallet backend. The prior combined Bitcoin/Trocador guidance commit must be superseded; only Other coins uses Trocador. Do not mark direct BTC complete until receiving wallet configuration and live capability are verified. The one-time manual top-up uses the existing admin credit contract after owner verifies payment; no live credit performed.

Follow-up dependency pins/build verification and owned commit/push remain. Do not edit or open reply text files again; owner has already sent the reply. No release, device installation or payment performed. CI not checked. Preserve unrelated guest-app changes in Breeze, Practice music changes and Entity profile-sync plan.

## Follow-up milestones

- Breeze 836d5eddc pushed: visible outlined Profile, debug-only guests, first Entity/Lumi/Practice pins and generated lock. Portable/web builds plus responsive account UI and native debug probes passed. CI not checked.
- Practice fb65b416 pushed: distinct hold labels in ten locales and named pattern in results. Actual full runner browser flow passed: edit/restart persistence, zero-hold skip, one-second countdown, pause/resume/discard, actual three-minute completion with Custom 2-0-3-1 and 30 cycles. Parent read the passing receipt. Updated dependency pin and canonical SDK lock regeneration completed; current portable app build passed. Build used the existing sibling source links; full standalone Practice browser verification is recorded above.
- Mesh server b3a18a2 pushed with BTC quote fields and local lifecycle/HTTP/native checks. Not deployed; live API remains unchanged. Dedicated receiving/wallet task is separate from pricing and still in progress.
## Secret-scanning finding

GitHub alert #2 flagged an internal Harmony command receipt embedded in this plan as a Databricks session token. Exact comparison with the saved structured command result confirmed its non-credential provenance. Removed internal command IDs from public notes. The alert remains open; no credential rotation, history rewrite or alert dismissal performed. The older Google API-key alert was already resolved as revoked.
