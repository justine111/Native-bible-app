const { getDefaultConfig } = require('expo/metro-config');
const { withUniwindConfig } = require('uniwind/metro');

const config = getDefaultConfig(__dirname);

// The Bible text ships as .bible files (plain JSON). Treat them as assets so
// they are copied into the app instead of being parsed into the JS bundle.
config.resolver.assetExts.push('bible');

module.exports = withUniwindConfig(config, { cssEntryFile: './global.css' });
