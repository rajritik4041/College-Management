# MCAET Academic Portal — React Native CLI Mobile App

TypeScript **React Native CLI** mobile application (no Expo) for **Mahamaya College of Agricultural Engineering & Technology (MCAET)**, Akbarpur, Ambedkar Nagar, U.P.

---

## 1. Prerequisites
- Node.js `>= 22.11.0`
- JDK 17 (`JAVA_HOME` configured)
- Android Studio & Android SDK (`ANDROID_HOME` configured)

---

## 2. Environment & Installation

1. Copy `.env.example` to `.env` and configure `API_BASE_URL` (`http://10.0.2.2:8000/api/v1` for local Android Emulator, or your deployed `https://.../api/v1` Render URL for physical devices/release).
   Also update `src/config/env.ts` if targeting a deployed production HTTPS URL.
2. Install JS packages:
   ```bash
   cd "MCAET College"
   npm install
   ```

---

## 3. Running Locally & Testing (Web Browser + Android)

```bash
# Test in Web Browser first (opens http://localhost:3000 via Webpack + react-native-web)
npm run web

# Start Metro bundler (with cache clear: npm start -- --reset-cache)
npm start

# Run on Android Emulator / Device
npm run android

# TypeScript check, Web production bundle & Jest unit/integration tests
npx tsc --noEmit
npm run web:build
npm test -- --watchAll=false
```

---

## 4. Android APK & AAB Release Build Instructions

1. **Generate a release keystore** (keep outside git):
   ```bash
   keytool -genkeypair -v -storetype PKCS12 -keystore mcaet-release.keystore -alias mcaet-key -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Configure signing in `android/gradle.properties` and `android/app/build.gradle` (`signingConfigs.release` referencing your keystore, never commit passwords).
3. Build Release **APK** (for direct testing/distribution):
   ```bash
   cd android
   ./gradlew assembleRelease
   # Output: android/app/build/outputs/apk/release/app-release.apk
   ```
4. Build Release **AAB** (for Google Play Console):
   ```bash
   cd android
   ./gradlew bundleRelease
   # Output: android/app/build/outputs/bundle/release/app-release.aab
   ```

---

## 5. ERP Role Modules & Responsive Navigation

Authenticated users automatically receive a responsive role-scoped navigation rail (`ErpSidebar` on desktop widths `>= 960px` and modal ERP menu + bottom tabs on mobile):
- **Admin:** Dashboard, Students, Faculty, Approvals, Academic Records, Documents, Attendance Reports, Notices, Timetable & Calendar, Helpdesk, Institutional Analytics, Bulk Student Import, Data Export, Audit Logs, Settings.
- **Faculty:** Dashboard, My Students, Subject Attendance Marking, Scoped Notices, Timetable & Calendar, Academic Records, Document Verification, Student Requests.
- **Student:** Dashboard (with 8-item Profile Completion & Verification tracker), My Profile, Academic Records, Semester Results (with Mandatory Marksheet & Consolidated Academic Summary PDF), Documents, Attendance, Timetable & Calendar, Notices, Notifications & Preferences, QR Digital ID Card, Helpdesk, Settings.
