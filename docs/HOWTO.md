# MandorAja v2 — Panduan Build, Signing, Debug & Release (`HOWTO`)

Semua perintah di bawah dijalankan dari folder root **`d:\MandorAjav2`** menggunakan **PowerShell**.

---

## 1. Build Debug APK (Untuk Testing di HP)

```powershell
cd android
.\gradlew.bat assembleDebug -PreactNativeArchitectures=arm64-v8a
cd ..
```

- **Lokasi file APK:** `android\app\build\outputs\apk\debug\app-debug.apk`
- **Install langsung ke HP (via USB Debugging):**
  ```powershell
  adb install -r android\app\build\outputs\apk\debug\app-debug.apk
  ```

> **Catatan:** Setelah `app-debug.apk` terpasang, jalankan Metro bundler dari root dengan `npx expo start --dev-client` agar HP dapat memuat kode JS/TS terbaru.

---

## 2. Build Release APK & Play Store Bundle (`.aab`)

Signing release sudah otomatis membaca [keystore.properties](file:///d:/MandorAjav2/keystore.properties) dan [mandoraja-release.keystore](file:///d:/MandorAjav2/mandoraja-release.keystore) melalui plugin [plugins/withAndroidSigning.js](file:///d:/MandorAjav2/plugins/withAndroidSigning.js).

### A. Build Android App Bundle (`.aab` untuk Google Play Store)
```powershell
cd android
.\gradlew.bat bundleRelease
cd ..
```
- **Lokasi file `.aab`:** `android\app\build\outputs\bundle\release\app-release.aab`

### B. Build Release APK (Untuk distribusi langsung / testing release)
```powershell
cd android
.\gradlew.bat assembleRelease
cd ..
```
- **Lokasi file APK Release:** `android\app\build\outputs\apk\release\app-release.apk`

---

## 3. Naikkan Versi Play Store & Clean Prebuild

Sebelum merilis update baru ke Play Store:
1. Buka [app.json](file:///d:/MandorAjav2/app.json), naikkan:
   - `"version"`: misal `"1.0.0"` → `"1.0.1"`
   - `"android.versionCode"`: misal `1` → `2`
2. Regenerate folder `android/` dengan clean prebuild (signing & config Windows CMake otomatis terpasang kembali):
   ```powershell
   npx expo prebuild --platform android --clean
   ```
3. Jalankan build release:
   ```powershell
   cd android
   .\gradlew.bat bundleRelease
   cd ..
   ```

---

## 4. Menjalankan Admin Web Dashboard (`admin-web/`)

- **Mode Development:**
  ```powershell
  cd admin-web
  npm run dev
  ```
  Buka **http://localhost:5173/** di browser.
- **Build Production:**
  ```powershell
  cd admin-web
  npm run build
  ```

---

## 5. Verifikasi Kode & Stress Test

```powershell
npx expo lint
npx tsc --noEmit
node scripts/stress-test.mjs
```
