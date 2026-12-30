# More Apps distribution evidence

The installer controls the links shown in More Apps. The checks below use
public listings from 21 December 2026 and genuine Android package records.
On 30 December 2026 the F-Droid APIs still recommended Werkzeug code 21
and Shovey code 188. Both US English Play pages still returned HTTP 404. The Moto
again reported a null installer for `xyz.waozi.inbe`.

## Official listings

The Android manifests identify Werkzeug as `xyz.waozi.pass` (the original
Pass ID) and Shovey as `xyz.waozi.shovey`:
`../werkzeug/packaging/android/AndroidManifest.xml` and
`../shovey/packaging/android/LoveManifest.xml`.

| App | Official F-Droid | Official Google Play (English, US) |
| --- | --- | --- |
| Werkzeug | [Package page](https://f-droid.org/packages/xyz.waozi.pass/): HTTP 200, Werkzeug. [Package API](https://f-droid.org/api/v1/packages/xyz.waozi.pass): HTTP 200, suggested 0.4.7 (21). | [Package page](https://play.google.com/store/apps/details?id=xyz.waozi.pass&hl=en&gl=US): HTTP 404, Not Found. |
| Shovey | [Package page](https://f-droid.org/packages/xyz.waozi.shovey/) returned HTTP 200. [Package API](https://f-droid.org/api/v1/packages/xyz.waozi.shovey) recommends 0.6.180 (188). | [Package page](https://play.google.com/store/apps/details?id=xyz.waozi.shovey&hl=en&gl=US): HTTP 404, Not Found. |

A build recipe, submission or monitor entry does not establish a published
listing. These public Play responses do not establish availability in every
country, account or private testing track. Neither Play link is enabled.

F-Droid installs open the official package pages for Shovey and Werkzeug.
Direct installs lead to Shovey’s downloads and Werkzeug’s latest APK.
Desktop and browser users get the web versions. Google Play and unknown
stores show only the Waozi shop, which is available to everyone.

## Genuine installer evidence

The Moto e6 play running Breeze 2.1.68 and the Pixel 3a running 2.2.0 both
reported a null installer for the production package. Both qualify as sideloads.

`src/installer/BreezeInstaller.java` reads this app's installing package via
`getInstallSourceInfo(...).getInstallingPackageName()` on API 30+ and
`getInstallerPackageName(...)` on older Android. It normalizes null to
`sideload`; lookup failures return `unknown`. The edition/billing descriptor
does not select the marketplace.

There is no genuine F-Droid or Google Play Breeze installation among these
observations. Current-tree provider execution and real outbound link opening
on those store installations remain unverified. No installer metadata was
changed to manufacture evidence.

## Local regression check

Run the check from the Breeze repository.

```sh
node android/test-more-apps.mjs
```

This transpiles the actual More Apps component and routing function. It checks
16 isolated policy inputs, the cards each may show, exact destinations and labels, and
both native button and absent-provider anchor actions. The service is
intercepted: no URL is opened. These cases establish application policy, not installation origin.
