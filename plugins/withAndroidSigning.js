const { withAppBuildGradle } = require('@expo/config-plugins');

/**
 * Expo Config Plugin to configure Android release signing from root/keystore.properties
 * on every `expo prebuild` (including `--clean`).
 */
module.exports = function withAndroidSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    let contents = mod.modResults.contents;

    const propsSnippet = `
def keystorePropertiesFile = rootProject.file("../keystore.properties")
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}
`;

    if (!contents.includes('keystorePropertiesFile')) {
      contents = contents.replace('android {', `${propsSnippet}\nandroid {`);
    }

    const releaseSigningBlock = `        release {
            if (keystorePropertiesFile.exists()) {
                storeFile rootProject.file(keystoreProperties['storeFile'])
                storePassword keystoreProperties['storePassword']
                keyAlias keystoreProperties['keyAlias']
                keyPassword keystoreProperties['keyPassword']
            }
        }`;

    if (!contents.includes('signingConfigs {\n        release') && contents.includes('signingConfigs {')) {
      contents = contents.replace(
        'signingConfigs {',
        `signingConfigs {\n${releaseSigningBlock}`,
      );
    }

    // Point release buildType to signingConfigs.release
    contents = contents.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?signingConfig\s+)signingConfigs\.debug/,
      '$1signingConfigs.release',
    );

    // Shorten CMake buildStagingDirectory & object path on Windows to avoid 260-char ninja limit
    if (!contents.includes('buildStagingDirectory')) {
      contents = contents.replace(
        'android {',
        `android {\n    defaultConfig {\n        externalNativeBuild {\n            cmake {\n                arguments "-DCMAKE_OBJECT_PATH_MAX=220"\n            }\n        }\n    }\n    externalNativeBuild {\n        cmake {\n            buildStagingDirectory file("D:/c")\n        }\n    }`,
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });
};
