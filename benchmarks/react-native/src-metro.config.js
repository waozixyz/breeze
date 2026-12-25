// Metro config for the stock Android bundle check of the production src/
// components. The stock project lives in build/rn; this config widens its
// roots so Metro may read imports that reach outside the benchmark folder and
// resolves every package against the stock project's node_modules.
const path = require("path");

const root = path.resolve(__dirname, "..", "..");
const rn = path.join(root, "build", "rn");
const { getDefaultConfig, mergeConfig } = require(
  require.resolve("@react-native/metro-config", { paths: [rn] })
);

const defaults = getDefaultConfig(rn);

module.exports = mergeConfig(defaults, {
  projectRoot: rn,
  // Only what the production entry needs: the stock project itself, this
  // benchmark folder, and the production source directories it imports.
  watchFolders: [
    rn,
    __dirname,
    path.join(root, "src", "navigation"),
    path.join(root, "src", "profile")
  ],
  maxWorkers: 2,
  resolver: {
    nodeModulesPaths: [path.join(rn, "node_modules")]
  }
});
