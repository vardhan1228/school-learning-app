# Vins Spark for phones

The Flutter app for Android and iOS (the user asked for a phone app in Flutter, 2026-12-04). It opens
the web app, https://school-learning-app.awscloud77777.workers.dev, full screen, so lessons, Tutor Tara, AI Studio, the parent's
Overview and the teacher pages are the same as on the web, and every `npm run -s deploy` reaches the
app straight away, with no app update needed.

Around the web view (`lib/main.dart`):

- a splash with the logo while the first page loads, and a progress line at the top after that
- a "No internet" screen with Try again when a page can't load
- the back button goes back a page, and leaves the app from the first one
- the microphone for talking to Tara (and the camera): Android asks once, iOS asks by itself
- Tara speaks without a tap first (media plays without a user gesture)
- file fields on Android (a teacher adding a student's photo) open "Take a photo" or "Choose from photos"
- links to other sites, phone numbers and email open in the phone's browser or app
- the progress card's Download button hands the picture to the app, which opens the share sheet
  (save to photos or files, or send it); the page knows it's in the app from the user agent,
  which ends `VinsSparkApp/1.0`, and hides Print report there (`.in-app .no-app` in styles.css)

The icon is the logo's book and star (`assets/icon/`), made with `dart run flutter_launcher_icons`.

## Build

```sh
flutter pub get
flutter test
flutter build apk --release      # build/app/outputs/flutter-apk/app-release.apk
flutter build appbundle          # for Google Play
flutter build ios                # needs the full Xcode and CocoaPods
```

The release build is signed with the debug key for now: fine to install on phones and share, but
Google Play needs an upload key (android/key.properties) and the App Store an Apple developer team.
