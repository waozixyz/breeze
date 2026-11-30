.DEFAULT_GOAL := build-bundle

ZIRAN ?= ziran
PACKAGE_FLAGS ?= --locked
BUNDLE ?= $(abspath build/habits.zx)
SOURCES := $(shell rg --files src assets)
ENTITY_PLATFORM := linux-x86_64-gnu
ENTITY_ASSETS := build/desktop-entity-assets

.PHONY: build-bundle build-desktop-entity run-desktop-entity
build-bundle: $(BUNDLE)

$(BUNDLE): Makefile ziran.toml ziran.lock $(SOURCES)
	mkdir -p $(dir $@)
	@set -eu; \
		kryon=$$($(ZIRAN) pkg path kryon $(PACKAGE_FLAGS)); \
		atlas=$$(mktemp -d "$(dir $@).kryon-icons.XXXXXXXX"); \
		trap 'rm -rf -- "$$atlas"' EXIT; \
		cp "$$kryon/icons/ui.webp" "$$atlas/ui.webp"; \
		$(ZIRAN) bundle --project $(PACKAGE_FLAGS) --root src --entry app:main \
			--asset-dir assets=assets --asset-dir "icons=$$atlas" -o "$@" src/app.tsx

build-desktop-entity:
	mkdir -p $(ENTITY_ASSETS)
	@set -eu; \
		descriptor=$$($(ZIRAN) pkg artifact entity:native-profile --platform $(ENTITY_PLATFORM) $(PACKAGE_FLAGS)); \
		kryon=$$($(ZIRAN) pkg path kryon $(PACKAGE_FLAGS)); \
		stage=$$(mktemp -d "$(ENTITY_ASSETS)/.stage.XXXXXXXX"); \
		trap 'rm -rf -- "$$stage"' EXIT; \
		$(ZIRAN) bundle --project --offline $(PACKAGE_FLAGS) --define KRYON_HOSTED_UI --define HABITS_RECORD_VIEWS \
			--root src --entry guest:main --asset-dir assets=assets \
			-o "$$stage/habits.zx" src/standalone_entity/guest.zi; \
		cp "$$(dirname "$$descriptor")/entity.zx" "$$stage/entity.zx"; \
		mkdir -p "$(ENTITY_ASSETS)/icons"; \
		cp "$$kryon/icons/ui.webp" "$(ENTITY_ASSETS)/icons/ui.webp"; \
		mv "$$stage/habits.zx" "$$stage/entity.zx" "$(ENTITY_ASSETS)/"
	LDLIBS="$(LDLIBS) -l:libgtk-3.so.0 -l:libgdk-3.so.0" \
		$(ZIRAN) tool kryon build --profile desktop_entity $(PACKAGE_FLAGS)

run-desktop-entity: build-desktop-entity
	./build/Habits-desktop_entity
