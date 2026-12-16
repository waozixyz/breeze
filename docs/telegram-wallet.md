# Telegram Wallet / Walt funding for Dew

Updated 2026-12-16. The optional Walt Pay backend and portable Entity checkout
are implemented; production activation is still pending. No live payment,
bot message or merchant configuration was performed during this work.
Coverage is specific to the account, asset, network and distribution.

The checkout reviews exact BTC and Dew amounts, saves the attempt before its
owner-signed request, links the existing Lumi account explicitly, opens its
account-bound Telegram handoff and resumes the same order after interruption.
Opening Telegram never credits Dew. Only authenticated issuer settlement does.
See the [server contract and activation instructions](https://git.waozi.xyz/ziran/mesh-server/src/branch/master/docs/walt-pay.md).
Merchant credentials, approval for this Dew product/handoff, and the documented
refund/hold procedure remain activation prerequisites. Direct on-chain BTC
monitoring has a separate native-wallet snapshot issue; this integration does
not activate it or change wallet backends.

The server's native Wasabi wallet completed its initial filter download and
preserved its receiving address across a controlled restart. Recovery backups
were verified on the server and independently on the owner's machine. However,
loaded `getwalletinfo` fails with `No coordinator configured` while CoinJoin is
disabled, and the available RPCs do not expose one coherent processed-chain tip
and coin set. Automatic on-chain credit remains unbound until those actual API
failures are fixed; completed header downloads alone do not establish readiness.

## Recommendation and verified coverage

Keep the existing direct Bitcoin funding path for native BTC. Treat Walt Pay
merchant checkout and self-custodial TON Connect as separate integrations.
Never switch networks, assets or services automatically after a failure.

| Path | Verified capability | Boundary |
| --- | --- | --- |
| Custodial Walt BTC withdrawal | BTC on Bitcoin to an external receiving address | Requires healthy issuer BTC receiving/monitoring. Walt limits, fees and actual address acceptance apply. |
| Walt Pay | Server-created order, user-bound Telegram payment link, signed webhook and authenticated reconciliation | Requires approved merchant/store, API key, registered bot, verified Telegram identity and eligibility for Dew. Not a generic native-app checkout link. |
| DeFi Account / TON Connect | User-approved TON-chain connection and transaction request | Requires separate TON recipient, quote and confirmed-chain monitor. Cannot spend custodial BTC. |
| App-opening or contact-transfer link | Opens Walt or starts a user-to-user transfer | Does not prove an account-bound Dew purchase; opening/returning cannot trigger credit. |

The [supported-assets table](https://help.walt.io/article/716-supported-tokens-in-wallet)
lists BTC on Bitcoin. The [Jettons explanation](https://help.walt.io/article/43-jettons)
separates native BTC from TON-chain cbBTC: native BTC belongs to custodial Walt,
not the non-custodial DeFi address. [TON Connect help](https://help.walt.io/article/281-ton-connect-and-how-to-connect-apps)
describes DeFi Account connections and personal transaction approval. Wrapped
tokens and assets with matching names are not interchangeable deposits.

The [homepage](https://walt.io/) links to [@walt](https://t.me/walt).
[@wallet](https://t.me/wallet) also shows the verified Walt (ex. Wallet) name.
Neither home link is a payment confirmation API.

### Reported 39,000 sat payment and address rejection

The [withdrawal FAQ](https://help.walt.io/article/13-withdrawals) documents the
external-wallet workflow but gives no BTC address-format allowlist. Reads of the
withdrawal, fees and supported-token pages on 2026-12-16 found no Taproot, bc1p,
Bech32 or SegWit support/exclusion statement. This is limited to those pages,
not an exhaustive search of the help center or an in-app test. The customer's
address independently passed the mainnet Bech32m checksum, witness-version 1,
32-byte program and padding checks from [BIP 350](https://github.com/bitcoin/bips/blob/master/bip-0350.mediawiki).
Its in-app rejection is unresolved. Do not label bc1p unsupported or silently replace the
allocated address. Check the selected BTC external-wallet screen and plain copied
address before diagnosing a validation defect.

The [fee FAQ](https://help.walt.io/article/50-fee-rates-and-limits) lists a
10,000 sat withdrawal minimum and 8,000 sat fee, expressly variable, with in-app
values taking priority. The owner reported a payment of 0.00039 BTC (39,000 sat),
which exceeds that minimum. If 39,000 sat must reach us and the actual fee is
8,000 sat, the combined budget is 47,000 sat; a 39,000 sat total budget leaves
31,000 sat after that fee. These are conditional sums,
not a live quote or a claim about the current UI. Show recipient amount and
estimated sender cost separately. Issuer minimum and Dew conversion are separate.

An existing manual top-up receipt is separate from on-chain verification.
Investigating an earlier address rejection or enabling automatic payments must
not repeat that credit; reconcile the original payment reference first.

## Current Walt Pay API

Verified from the [official ReDoc](https://docs.walt.io/pay/) and its linked
[OpenAPI schema](https://docs.walt.io/pay/integration-schema.yaml), fetched over
HTTPS without login on the investigation date. The schema identifies Walt Pay
v1.2.0 and server `https://pay.walt.io`. The old `https://docs.wallet.tg/pay/`
redirects here. Third-party SDK examples are not current capability evidence.

| Operation | Contract |
| --- | --- |
| `POST /wpay/store-api/v1/order` | Server header `Wpay-Store-Api-Key`. Required: decimal-string `amount.amount`, `amount.currencyCode`, `externalId`, `description`, `timeoutSeconds`, `customerTelegramUserId`. Optional return URLs, custom data and auto-conversion currency. |
| `GET /wpay/store-api/v1/order/preview?id=…` | Authenticated status and `directPayLink`; `payLink` is deprecated. |
| `GET /wpay/store-api/v1/reconciliation/order-list?offset=…&count=…` | Paginated records include external ID, payer, order amount and selected payment option. |
| `GET /wpay/store-api/v1/reconciliation/order-amount` | Total created-order count, including unpaid; not proof of revenue. |
| Merchant-configured HTTPS webhook | Batched `ORDER_PAID` / `ORDER_FAILED`, repeated delivery expected; `eventId` identifies the event. |

Order states: `ACTIVE`, `EXPIRED`, `PAID`, `CANCELLED`. Creation returns `ALREADY`
for identical repeated parameters and `CONFLICT` for different parameters with a
reused external ID. Persist the intended request before creation and reuse it on
ambiguous retries. TTL is 30–864,000 seconds. No merchant cancellation endpoint is
exposed; closing our sheet cannot promise to cancel or reverse an upstream order.

Currency enum: `TON`, `NOT`, `BTC`, `USDT`, `EUR`, `USD`, `RUB`. Fiat denotes pricing,
not fiat payment acceptance. Listed merchant-order minima: 0.001 TON, 0.000001 BTC
(100 sat), 0.01 USDT/USD/EUR, 0.1 RUB; NOT minimum is not specified. Precision:
TON 9, BTC 8, USDT 6, fiat 2. These are not on-chain withdrawal limits. Network
availability cannot be inferred from a currency enum. Current help uses GRAM
where this schema still uses TON; confirm actual store asset mapping at activation.

Merchant fee is disclosed after application approval, not a verified universal
percentage. Optional auto-conversion adds 1%; low-value restrictions apply
(1.3 USD, or 3 USD for BTC). Without conversion the merchant receives the chosen
payer currency. Default settlement hold is 48 hours, then withdrawal to the
merchant's own Walt account. The documented refund path is manual from that
account; this schema does not expose a refund API.

`directPayLink` is explicitly restricted to the registered store's Telegram bot
dialog and matching `customerTelegramUserId`. Troubleshooting says outside-bot/
WebApp opening fails and Telegram Gaming Platform is unsupported. A native
Breeze URL-open alone is insufficient; no generic deep-link support is promised.

### Digital Dew eligibility

Dew funds digital app functionality. [Telegram's digital-goods FAQ](https://core.telegram.org/bots/payments-stars#faq)
requires Stars for digital goods sold by bots/Mini Apps inside Telegram, including
when a separate external website exists. Cryptocurrency is not a substitute in
that context. See [developer terms 6.2](https://telegram.org/tos/bot-developers#6-2-digital-goods-and-services).

External native/WebZX Breeze is not inherently a Mini App. Public docs do not
establish eligibility of its proposed user-bound bot checkout for external Dew
credits. Do not assume that originating outside Telegram exempts checkout inside
Telegram. An owner-obtained eligibility answer identifying the actual product
and handoff, plus store approval, is an activation gate. The schema's historical
VPN example does not override current Telegram policy. This integration neither
adds Stars nor changes existing payment channels.

### Reuse the existing Lumi bot

Repository evidence: `mesh-server/docs/lumi.md` identifies `@inlumi_bot`, one-use
account linking and the authenticated `/api/v1/lumi/telegram/webhook`.
`internal/server/lumi_telegram.go` verifies that webhook, dispatches existing
Stars events first, and separates private users from group conversations.
`docs/telegram-stars.md` already documents issuer-bound Stars purchases and
refund/recovery rules. Reuse this bot and server lifecycle. Do not create another
bot, replace its webhook/conversation routing or enable a new Stars channel.
These are source observations, not a live production configuration verification.

Conditional on merchant and product eligibility, the concrete handoff is:

1. Entity sends an authenticated, account-signed intent to
   `POST /api/v1/tokens/purchases/walt/intents`. Server fixes account, app, issuer,
   product, amount and expiry. Bind the expected payer from the existing verified
   private-chat link. If unlinked, require the explicit existing link flow first;
   a payment URL must never relink an account automatically.
2. Return `https://t.me/inlumi_bot?start=dew_<opaque-token>`. Use a short-lived,
   single-use random token, stored hashed, not identity or price data in the URL.
   [Telegram deep-link rules](https://core.telegram.org/bots/features#deep-linking)
   allow base64url characters and at most 64 characters for the whole parameter.
   A 32-byte token encoded in 43 base64url characters plus `dew_` fits.
3. Add narrow `/start dew_…` dispatch after authenticated private-chat validation,
   before generic start/link/chat handling. Preserve Stars, `/start auth_…`, normal
   links, groups and conversations. Implementation is in
   `internal/server/walt_pay_bot.go` with one coordinated hook in
   `lumi_telegram.go`. Keep payment tokens out of the model, chat sync and routine
   logs. Claim Telegram update IDs durably.
4. Match incoming `message.from.id` to expected payer, account, issuer, bot and
   unexpired intent. Atomically bind redemption to one order; same-payer replay
   recovers that order. Other users, group updates, expired tokens and changed
   bindings cannot redeem it.
5. Create/recover the Walt order with that exact `customerTelegramUserId` and the
   store registered to Lumi. A future authorized bot reply can present its
   `directPayLink` in a regular inline URL button. The schema's bot design rule
   requires a purse emoji and “Walt Pay” or “Pay via Walt”, first among buttons.
   Validate the provider-returned link rather than constructing `wpay_order` URLs.
   No real bot reply was sent during development or verification.
6. Breeze retains the opaque intent/order ID and polls its issuer. Bot replies,
   clicks, `/start` and return links never credit Dew. Signed provider events and
   authenticated reconciliation feed the single-receipt settlement below.

This addresses technical bot-dialog/payer binding, not the digital-goods policy.
Keep it inactive until eligibility is established. Existing Lumi credentials can
be reused server-side without disclosure; merchant approval, Store API key and
store registration are separate blockers.

## Portable interaction

Use Entity's existing native ZX controls and shared theme. Breeze embeds the same
sheet; do not add a WebView, HTML wallet picker or separate desktop UI. Signing
and wallet approval happen in the real wallet app.

```mermaid
flowchart LR
  A[Choose Dew amount] --> B[Review asset, network and price]
  B --> C[Approve in actual wallet]
  C --> D[Waiting for verified payment]
  D --> E[Issuer commits one Dew receipt]
  E --> F[Show receipt and refreshed balance]
  C --> G[Cancelled or rejected]
  G --> B
  D --> H[Close and resume same order]
  H --> D
```

1. **Amount:** calm header with balance/account, amount cards and editable amount;
   selected method shows asset and network, not just a Telegram logo.
2. **Review:** one summary card shows Dew received, recipient amount/currency,
   expiry, fee source and estimate time. Unknown fees say they are shown in the
   wallet. Never fabricate a successful estimate or hardcode a current fee.
3. **Open wallet:** only a real available capability presents a pay action.
   Merchant orders use the permitted registered-bot handoff, TON uses TON Connect,
   and BTC uses its actual address, copy/QR and BIP21 intent. Opening Walt home is
   labeled as opening the app. On desktop put the QR beside the summary; mobile
   stacks them with one large primary action. QR and text encode the same intent.
4. **Pending:** distinguish waiting, payment received and adding Dew. Returning to
   Breeze or receiving a signing result never marks paid. Resume the same order
   after interruption with Check status and a readable order reference.
5. **Receipt:** only the issuer ledger receipt permits success and balance refresh.
   Paid-but-uncredited says Dew pending and retries reconciliation without charging.

Cancel closes the local sheet and pauses UI polling while preserving IDs. A new
attempt after rejection/expiry requires explicit action and reconciliation;
ambiguous create timeouts retry the same ID. Closing/expiry cannot discard a
subsequently verified payment. Account/node switches invalidate callbacks and
isolate order state; old payments remain bound to their original owner. Do not
automatically retry wallet signing or change methods after rejection.

Use semantic labels, visible keyboard focus, 44+ px touch targets, Escape/back,
contrast-safe text, reduced motion and selectable wrapping addresses. Status and
copy feedback cannot rely on color. Translate every touched state/error key in
all shipped Entity locales before exposing the method.

## Implemented server contract

Mesh owns merchant credentials, immutable quotes, the existing Lumi bot hook,
signed webhooks, authenticated reconciliation and the issuer ledger. Entity owns
the shared native checkout; Breeze passes its distribution identity and purchase
app `inbe`. No native client receives the merchant API key or provider pay link.

API prefix: `/api/v1/tokens/purchases/walt`.

- `GET /capabilities?app_id=inbe` reports availability, its reason, exact integer
  quote strings, `currency:BTC`, `handoff:telegram_bot` and required signed intents.
- `POST /intents` requires the account session plus owner/device authorization.
  It accepts `app_id`, `product_id`, durable `request_id`,
  `expected_amount_atoms` and `expected_token_units`. Expected values verify the
  reviewed server quote; they do not set prices. A new stale quote is rejected
  before allocation. Retries recover the same persisted terms.
- `GET /orders/{id}` returns only the owner's normalized order and receipt ID.
  States are `awaiting_payer`, `creating`, `active`, `expired`, `cancelled`,
  `credited`. Only `credited` carries a receipt. The bot handoff deadline is
  separate from the authenticated provider's actual payment status.
- `POST /webhook` verifies the bounded raw body and the official
  `METHOD.path.timestamp.base64(body)` HMAC-SHA256 signature, checks time, and
  durably deduplicates events before authenticated reconciliation.

Reconciliation checks store, provider/external ID, buyer, BTC amount and issuer
binding. Ledger credit uses stable `walt_order` / `store:order` references and
persists the receipt with local state in one transaction. Poll/webhook races
converge on one credit. Failed events, returns and bot clicks cannot credit.
The existing server lifecycle advances a bounded, durable pagination cursor;
no new background service is added. Paid orders remain recoverable when new
checkout is disabled. Manual refunds need the documented issuer hold/reversal
procedure; automated refund safety is not implemented.

## Separate TON Connect phase

The [official overview](https://docs.ton.org/applications/ton-connect/overview) and
[headless reference](https://docs.ton.org/applications/ton-connect/get-started)
describe manifest, wallet discovery, universal-link/QR sessions and
`sendTransaction`. Implement one portable controller with account/device-scoped
session storage, explicit disconnect, feature negotiation, mainnet and expiry
checks. An address proof is not a payment proof; a returned signed BoC is not a
confirmed deposit. Native ZX cannot assume browser DOM or extension APIs exist.

Required: owner-designated TON recipient, asset/decimals, quote policy and a
read-only chain provider. [Official processing guidance](https://docs.ton.org/applications/payments/overview)
requires finalized payment observation. Match recipient, network, amount and
order payload; reject failed/bounced transfers before issuing a receipt.
For [jettons](https://docs.ton.org/applications/payments/jettons), verify trusted
master and derived wallet/notification, not display symbol. Native coin, USDT,
NOT and cbBTC need distinct capability entries. None is enabled by this document.

## Distribution policy and F-Droid exclusion

The owner requests Walt exclusion from the F-Droid edition if proprietary,
with optional support in eligible other editions. Treat Walt's hosted merchant
service as an external service without a verified FLOSS implementation/license;
a published HTTP schema is not a source license. Walt's
[DeFi security FAQ](https://help.walt.io/article/86-security) discusses source
publication as a future possibility. That is evidence about DeFi Account, not
proof of the license of every Walt component. Non-custodial does not mean FLOSS,
and an external Telegram client must be assessed separately from the Walt
service. This design needs no bundled Walt SDK.

The [F-Droid inclusion policy](https://f-droid.org/docs/Inclusion_Policy/)
requires FLOSS app code, dependencies and build tooling with published sources;
a proprietary SDK cannot be made acceptable merely by hiding its button.
Exclude any such dependency from the F-Droid build, including transitive code.
A FLOSS connector using a proprietary HTTP service is a different case.
F-Droid's [anti-feature definitions](https://f-droid.org/docs/Anti-Features/)
cover proprietary network services (`NonFreeNet`), promotion of nonfree apps
(`NonFreeAdd`), and required external nonfree dependencies (`NonFreeDep`). These
labels do not automatically prohibit inclusion. Which apply depends on the
actual shipped behavior; optional Walt support alone does not establish that
Breeze requires a nonfree app to be useful. The owner's exclusion preference is
stricter than claiming that every proprietary service is forbidden by F-Droid.

| Edition | Walt availability |
| --- | --- |
| `fdroid` | Excluded at build/package time; no Walt controls, adapter, promotion or bot-payment handoff. Remote configuration cannot enable it. |
| `gplay` | Disabled and excluded under the current billing design. Preserve Play billing and its error handling. |
| Explicit direct distribution, including standard Android | Optional only when built with Walt capability and the issuer/merchant/product are approved; initially off. |
| Missing/unknown distribution marker | Walt unavailable; absence of Play billing is insufficient. |

[Google Play's payments policy](https://support.google.com/googleplay/android-developer/answer/9858738)
requires Play billing for digital functionality unless a specified exception or
enrolled regional program applies, and restricts links to other payment methods.
Being non-F-Droid does not establish eligibility. No alternative billing program
enrollment or exception is established here; preserve the current Play gate.
Telegram's separate digital-goods restriction above still applies to the bot
handoff even for direct builds. Existing BTC funding and future generic TON
Connect are separate capabilities, not ways to expose Walt in excluded editions.

### Build and capability implementation

The upstream SDK embeds an immutable distribution descriptor in the portable
image and exposes it through `service("distribution")("state")`. Breeze parses
its version, edition and strict boolean `waltPay`; absent or invalid metadata
means unknown/unavailable. Runtime environment changes cannot turn it on.

Only explicit direct builds with the capability can load Entity's optional
`wallet-funding` entry. Manifest selection happens before loading its source or
binary; F-Droid and Play select the disabled entry. Their portable module graphs
omit the connector, provider URLs and its twelve-locale text. Normal account,
Play billing and existing direct funding paths remain independently selected.
The UI also requires authenticated server capability and an eligible account.
HTTP edition strings are not distribution attestation.

Decoded portable graphs and APK/AAB ZIP/native/DEX scanner fixtures enforce
exclusion. Local checks include actual Breeze F-Droid and Play ZX04 builds with
the Walt flag forced on, both still excluded; source/installed-binary selector
fixtures; and a headless Chromium WebZX distribution-service check. These do
not claim a new Android package installation or live merchant checkout.
The final direct-off, direct-on, F-Droid and Play builds used the dependency lock
with development links disabled; all four passed their distribution scans.
The same locked app sources also compiled to a native Linux executable.

## Activation requirements and verification

Merchant activation needs approved KYB/KYC merchant/store, an eligibility answer
for the actual Dew/native-to-bot use, server-only API key, registered bot and
verified user binding, trusted HTTPS webhook, validated return destinations,
disclosed fees/settlement/refund terms and issuer-authorized durable reconciliation.
A bot token is needed only if an approved bot handoff is built. Use the existing
server secret provider; never place secrets in `.zx`, repository files or logs.
No login, credential inspection or merchant application was performed here.

Before activation, verify:

- Decimal/schema boundaries, truthful asset/network capabilities, wrong owner/
  network, unknown enums, stale quote and missing configuration.
- Identical create retry, external-ID conflict, ambiguous timeout recovery,
  forbidden payer/store handoff and provider rate limits.
- Signature tampering/raw bytes/trailing slash, replay, repeated/out-of-order
  batches, webhook/poll race, persistence failures and crash between paid/credit.
- One durable receipt, unavailable-issuer retry, wrong amount/product/payer,
  paid-after-close/expiry and refund holds.
- One `.zx` build on requested mobile/desktop targets, private-display narrow/wide
  GUI checks, keyboard access, contrast/reduced motion, translated states and
  account changes while pending.
- Provider-supported non-charging fixtures first. Official demo payments use real
  assets; it is not a sandbox. Live payment/credit tests need separate authorization.

Local checks cover exact-money parsing, durable attempt recovery, stale quotes,
account changes and the actual owner-signing dispatcher. Entity type/native
source checks pass. Server fixtures cover signed intents, provider signatures,
ambiguous create recovery, payer binding and concurrent single-receipt credit,
including race checks and a native executable build. Distribution checks are
described above. Fixtures intercept provider traffic and send no real bot message.
CI and live merchant checkout have not been verified; no installation or release
is claimed for this feature. Final expiry regression/build status is recorded in
the server contract linked above.
