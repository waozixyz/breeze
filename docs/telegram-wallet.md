# Telegram Wallet / Walt funding for Dew

Investigated 2026-12-16. This is an implementation proposal; no new runtime
payment method is enabled. The owner requested analysis of complete Telegram
Wallet support and an attractive portable flow. Coverage must be stated per
account, asset, network and platform; a universal 100% promise is unsupported.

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

### Reported 37,000 sat payment and Taproot

The [withdrawal FAQ](https://help.walt.io/article/13-withdrawals) documents the
external-wallet workflow but gives no BTC address-format allowlist. Searches and
reads of current public withdrawal/deposit help found no Taproot, bc1p, Bech32 or
SegWit support/exclusion statement. The customer's valid mainnet Taproot address
rejection is unresolved. Do not label bc1p unsupported or silently replace the
allocated address. Check the selected BTC external-wallet screen and plain copied
address before diagnosing a validation defect.

The [fee FAQ](https://help.walt.io/article/50-fee-rates-and-limits) lists a
10,000 sat withdrawal minimum and 8,000 sat fee, expressly variable, with in-app
values taking priority. 37,000 sat exceeds that minimum. If 37,000 sat must reach
us and the actual fee is 8,000 sat, the combined budget is 45,000 sat; a 37,000
sat total budget leaves 29,000 sat after that fee. These are conditional sums,
not a live quote or a claim about the current UI. Show recipient amount and
estimated sender cost separately. Issuer minimum and Dew conversion are separate.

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
VPN example does not override current Telegram policy. This proposal neither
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

1. Entity sends an authenticated, account-signed intent to proposed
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
   links, groups and conversations. Implement in new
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
   No bot reply is sent by this investigation.
6. Breeze retains the opaque intent/order ID and polls its issuer. Bot replies,
   clicks, `/start` and return links never credit Dew. Signed provider events and
   authenticated reconciliation feed the single-receipt settlement below.

This addresses technical bot-dialog/payer binding, not the digital-goods policy.
Keep it inactive until eligibility is established. Existing Lumi credentials can
be reused server-side without disclosure; merchant approval, Store API key and
store registration are separate blockers.

## Portable interaction proposal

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

## Proposed ownership and server contract

These paths/routes are proposals, not implemented APIs. Keep reusable protocol
logic in shared C99 modules and device I/O in host providers. Merchant secrets
and upstream API calls belong only on the issuer server.

| Owner | Proposed boundary |
| --- | --- |
| Entity | New `profile/walt-funding-model.ts` and `profile/walt-funding.tsx`: capability validation, immutable order state and shared native sheet. Coordinate integration edits in `profile/game-panels.tsx` and shared locales with their owner. |
| Mesh server | New `internal/server/walt_pay.go`, `walt_pay_store.go`, `walt_pay_test.go`, focused routes/settings/protocol/migration changes; reuse issuer ledger credit. Do not modify the BTC worker's Wasabi adapter. |
| Ziran | Separately scoped public C99 `ton-connect` protocol/session module if TON is approved; typed portable bindings and existing host network/storage/URL I/O. SDK is reference material, not an embedded JS runtime. |
| Breeze | Existing Entity composition and app identity/return integration; this document is the only current change. |

Inspected existing Entity `bitcoinIntent`, `parseBitcoinFunding`,
`dew-bitcoin-address`/`dew-bitcoin-deposits` and server routes
`GET /api/v1/tokens/purchases/bitcoin/address` and `/bitcoin/deposits`.
`bitcoin_deposit_store.go` already uses the issuer ledger receipt. This inspection
does not certify live configuration or repeat the BTC worker's verification.

Proposed API prefix: `/api/v1/tokens/purchases/walt`.

- `GET /capabilities`: eligible platform/store, currencies/handoff and non-secret
  unavailability reason. Do not expose an unavailable method as payable.
- `POST /orders`: authenticated account, explicit amount/product, verified Telegram
  binding and attempt ID. Server persists immutable quote/expiry before creating
  upstream order; returns opaque ID, permitted handoff, amount and expiry.
- `GET /orders/{id}`: owner-authorized normalized state and ledger receipt.
  Bounded reconciliation belongs to the existing server lifecycle, not a new service.
- `POST /webhook`: configured trusted HTTPS path, bounded raw body and signature
  verification before parsing. Upstream signs `METHOD.path.timestamp.base64(body)`
  using HMAC-SHA256 with the store API key; compare base64 signature in constant
  time against `WalletPay-Signature`, using `WalletPay-Timestamp`. Preserve the
  exact configured trailing slash, implement clock/replay policy and durable event
  deduplication. Respond 200 after durable acceptance, without logging secrets.

Persist store/order ID, external ID, account/payer, immutable quote/product/
currency/amount, expiry, payment state, receipt and retry metadata. Keep int64
provider IDs exact (strings at client boundary); use integer atomic money units.

For verified `ORDER_PAID`, match the immutable local tuple and corroborate status/
identity with authenticated reconciliation. Invoke the existing issuer-only credit
primitive with source `walt_order` and stable `store:order` reference. Persist paid
state, deduplication and ledger receipt atomically, or durably retain paid work
for retry. Enforce one credit per order independently of event ID: webhook/poll
races and crashes converge on one receipt. Failed events and return URLs never
credit. A separately reviewed refund/reversal policy must prevent refunded
payments from leaving spendable Dew.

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

| Edition | Proposed Walt availability |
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

### Concrete build and capability plan

Repository observations: `release/android.sh` already sets
`ZIRAN_ANDROID_EDITION=fdroid` or `gplay`; ABI-named direct builds use the
standard path through `android/build.sh`. Ziran's `android/build.sh` accepts
`standard`, `fdroid`, `gplay` and adds the `play-billing` native/Java provider only
for `gplay`. However, Breeze's `src/profile/profile.tsx` currently derives
`direct` from an undefined `play-billing` state. Entity's
`profile/game-panels.tsx` accepts `edition` and its existing `direct()` permits
both `direct` and `fdroid`. Those are existing funding decisions, not a sufficient
Walt gate. Do not extend `direct()` to enable Walt.

Proposed implementation, not present yet:

1. Extend the shared Ziran build/package contract upstream with an immutable
   distribution/capability descriptor generated from the explicit edition.
   Expose it through a small native host service, proposed `distribution`, on
   Android and equivalent hosts. Pass the descriptor to the `.zx` linker too;
   use one shared Entity source/UI, with Walt modules and assets omitted from
   excluded packages. This requires explicit linker support if unavailable,
   not an assumed existing compiler flag or a second UI implementation.
2. Wire Breeze's release/debug build inputs explicitly and pass the real
   `fdroid`/`gplay`/`direct` edition plus `waltPay` capability through
   `src/profile/profile.tsx` and Entity's profile props. Define separate Walt
   controls/controller imports so exclusion does not remove ordinary account,
   receipt, Stars or existing direct-BTC behavior. Keep common portable logic
   in shared sources and device I/O in the host provider; add no proprietary
   SDK, WebView or runtime download of the omitted connector.
3. Require both the local built capability and authenticated issuer capability
   before showing controls, fetching Walt-specific capabilities, creating an
   intent or opening the bot. Server policy must independently require active
   merchant configuration and eligible product/payer. A client-supplied edition
   string is not authentication or cryptographic proof of a distribution;
   excluding the shipped client path must not be confused with attesting every
   third-party HTTP client. Merchant keys remain server-only.
4. Extend existing `android/check-fdroid.py` source/APK scans and release checks
   to assert no Walt provider, SDK, connector, branded assets, handoff or
   merchant secret in F-Droid output. Scan the relevant `.zx` module/resource
   manifest as well as DEX/native dependencies; scanner success alone does not
   prove a hidden UI cannot activate. Keep all dependencies/build sources
   auditable; never use scan exclusions to conceal proprietary components.
5. Verify edition/capability combinations: F-Droid cannot fetch/create/open Walt
   even if issuer advertises it; Play retains billing on provider errors;
   missing markers deny Walt; direct builds require both gates; account/issuer
   changes invalidate pending actions. Inspect packaged artifacts and run shared
   native UI checks for these cases before enabling an eligible edition. Build
   and scanner checks are future implementation acceptance criteria, not checks
   performed for this documentation-only change.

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

Current checks: official public docs/schema fetched and repository funding
boundaries read; documentation content, links and Git whitespace reviewed.
No runtime implementation, build, payment, login, balance credit, installation,
release or deployment is claimed by this documentation milestone.
