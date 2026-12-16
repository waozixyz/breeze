// The pinned trust anchor for downloaded guests. Trust comes only from this
// publisher key: a catalog is believed when its exact bytes verify against
// the signature next to it, never because of where it was fetched from.
// The environment override below only selects the fetch location for
// development and tests; it cannot change the key or relax any check.

import { env } from "ziran/process/command";

// Raw ML-DSA-44 public key (1,312 bytes) as hexadecimal, matching the
// publisher key held outside version control.
export const publisherPublicKey =
  "a86e73f056c1e7a633b675ccfbe0898ef3b71cab284beba068f445523d91063734107b026bc859a23238ec45e1d772059a9589cbaff4da128d58b7217bd4ea269d114fe4dd45c136716212cdc2a129d31772fddf7b04659012022daf302e1e0151b973ddb04fc702e29c9c4e89d26d53263469ce8e5bb2e56e7bc621b6a0b1b54b0905ceda17433b15dcd76ddb9a54aaf6fc8082c96ab640071075874caf966bc3ab762fb4dcfdd4e8b9601dbfa02016b8a137d81fc3a17353ab9592acfcc5e4af15f86c89ee82f37c284d6120fdb0decbc01f92a20cc882cd329c519222556b5e38446424b57256a50c650dcc81d7bc426ece42d89a8dba3a6d0aede1f1c2f4bab929daf700aad48e21a835a02f9902f64bf9d133b09239c73f20f0ea56574496872a9ee9b2da48ae173223431981892735d91d4586f81e7e5f750c321c364f87cd4bb2dc81949ba14960146ca2e30a2a5c83beb48deee070fc85aea2d8dc61fc36bc26cd18bd845cffa166cf7c5dd02521ce15c7c095d763f29baa5db001626b25b0be4985823f94cbf169d2da577f1480538d31403e57da60b18175adca7f99c04ac4e3763875b1117d35bdf273c81a4a512efce0d6e88e630f938e55caa58e2960168c70a81c2706136feeca7470b9aad2c1fd9b407f3d22f1cea7332f5b487f7e14a642d261ed85913b996e1130ed02a03379d0b93a784cf21637d4ba4cdc4e9c172b5deac598d4a9f8862819865ba49c600c0852618f8d4a073cebb111f37c1480fc4e2f4c04f8ca2ed9ca59fc6e5c020ee167d48875ebfac459c056c04c5005fd440c78ae760d8076bb89e175b4c048c284e46e43b885126a8f97c3c5ee187c4d71b979128495887c28870f5046166fc875cc2f9f1325b9ad792632bfa9b5b9f44eee8f3d4c0f120606359efb821cd161a08c79699d349499ad4097e66125abe88ad46a6f696d02ee34a1afdccf4f96fa326925b93f756f2273cb2158bf21b030e61dea35350c34555ba06ae0e82db5fac2fb2885b47711475e810964b30b405f5c1a0ec372926b5c724e4c787b0fe6ce039d4acb892bac6c41723422187636db9f4f9d63ceec516b9b93e1f1250cbbc611d3a5da396290519d11a86d762178d843c8d89db88e256ed87d3506165fa66f82e36d0c390afa0920b2d1642ce8b7b37da8208b668a1476fd690da969005e8ea617ec8b9f585b2fcb8dda22e9b190bf044ea239d48c1adb0719498493c424273df55082f7462f023a7df06fd7cd0bb72173fcc2a73a13eac611b22122b8eb7f58f3b9a2297684ace2f1ef9c4ecfa74af14f3cc6f821535ba619376b1361052a8a0482972d158f90e12d872b39c1b9dfbf509722e780a4cca09372b005186407091f3ac014fd3ce281517f4828192cc2590116a105d29423c85b60afe704ddde82b731616a9e7ae0d127d2646f91627fa601de8b64cd6d4df1ea484b0171a1b2bcaa066bbf5494ad0cd3b8f4e4820a8ebea85a26c0218482e58bf0642fbbc704e3c98ee717b48c2c71b2a35d31c0cb814b2c5a5ec4b6884cb3edb6bc5d1d125e51bb0f6f609f5b6baae14465361035f49891bceed916e15f3f43043e339358a2facf998a39942efab20eaeecb6a041beb3522c183a10692843f5e13f3ae321f759c6629104ab153a11e6973f206c71b9d1eeb564fb71fe96f34a016d6498944635d31922869ba6d6db48c199835a953e06b88bdcab782dd4b8c3e6684f0902c807dbf49ca40066535c05dea5a264c45db993fa50539b4caf6847b47f5c96206069cb3b8498ad5a1ec12f27d6de92cabf09ed7ac9e0c784ea080e60f1f906f61d4efc9e174f309e1a855f4fba";

// Production location. The signature is the sibling catalog.sig.
export const productionCatalogUrl = "https://innerbreeze.org/guests/catalog.json";

// Built-in Breeze identities a downloaded guest must never claim.
export const reservedIds = [
  "lumi",
  "habits",
  "practice",
  "lists",
  "diary",
  "library",
  "radio",
  "apps",
  "account",
  "profile",
  "guests",
  "breeze"
];

// Service operations a catalog entry may grant to its guest broker.
export const supportedOps = ["breeze-guest"];

/** The catalog location for this run. Development and tests point
    BREEZE_GUEST_CATALOG_URL at a local server; app hosts without a process
    service, such as Android, return the production URL. */
export function catalogUrl(): string {
  try {
    const override = env("BREEZE_GUEST_CATALOG_URL");
    if (override !== null && override !== "") {
      return override;
    }
  } catch {
    // Android may not provide the process host service.
  }
  return productionCatalogUrl;
}
