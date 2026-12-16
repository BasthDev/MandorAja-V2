const { AndroidConfig } = require('expo/config-plugins');

/**
 * Remove permissions the app never uses at runtime so they don't show up
 * in the Play Store permission declaration.
 *  - RECORD_AUDIO: added by expo-image-picker's config plugin, but the app
 *    only picks still images, never video with audio.
 */
module.exports = function withTrimPermissions(config) {
  return AndroidConfig.Permissions.withBlockedPermissions(config, [
    'android.permission.RECORD_AUDIO',
  ]);
};
