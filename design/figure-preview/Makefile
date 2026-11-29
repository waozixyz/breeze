ZIRAN ?= ziran
PACKAGE_FLAGS ?= --locked
# The choreography is maintained in this same Breeze checkout. External
# libraries, including Practices' figure types, resolve from the project lock.
MODULE_FLAGS := --module-path ../../src/practices \
	--module-path ../../src/practices/tai_chi \
	--module-path ../../src/practices/sun_salutation \
	--module-path ../../apps/practice \
	--module-path ../../apps/practice/src/native

.PHONY: all build-laws check ir run
all: build-laws
	$(ZIRAN) build --project $(PACKAGE_FLAGS) $(MODULE_FLAGS) --target=c --entry figure_preview:main --exe --release -o build/app

build-laws:
	$(MAKE) -C ../.. PACKAGE_FLAGS="$(PACKAGE_FLAGS)" build-laws

check:
	$(ZIRAN) check --project $(PACKAGE_FLAGS) $(MODULE_FLAGS)

ir:
	$(ZIRAN) ir --project $(PACKAGE_FLAGS) $(MODULE_FLAGS) --target=c -o build/ir

run: all
	./build/app/figure_preview
