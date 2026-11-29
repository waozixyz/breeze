#include "assets_host.h"

static AssetEntry web_bundle = {
    .path = (uint8_t *)"inbe.zx",
    .mime = (uint8_t *)"application/octet-stream",
};

// The browser transfers the bundle before main. Its bytes live until page exit.
void app_web_bind_inbe_bundle(uint8_t *data, size_t size) {
    web_bundle.data = data;
    web_bundle.size = size;
}

AssetEntry *asset_web_bundle_entry(void) {
    return web_bundle.data && web_bundle.size ? &web_bundle : NULL;
}
