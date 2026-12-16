const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

/**
 * Keep rules that must survive `expo prebuild` (which regenerates
 * android/app/proguard-rules.pro from the template).
 *
 * R8 full mode (AGP 9) strips the no-arg constructors that Room/WorkManager
 * need for reflective instantiation -> crash in WorkManagerInitializer on
 * release builds. WorkManager/Room arrive transitively via react-native-maps.
 */
const RULES = `
# Room/WorkManager keep rules (required for R8 full mode; see withProguardRules plugin)
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class * extends androidx.work.InputMerger { <init>(); }
`;

const MARKER = 'androidx.room.RoomDatabase';

module.exports = function withProguardRules(config) {
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const projectRoot = mod.modRequest?.platformProjectRoot ?? mod.modResults?.platformProjectRoot;
      const file = path.join(projectRoot, 'app', 'proguard-rules.pro');
      const contents = fs.readFileSync(file, 'utf8');
      if (!contents.includes(MARKER)) {
        fs.appendFileSync(file, RULES);
      }
      return mod;
    },
  ]);
};
