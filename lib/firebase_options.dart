import 'package:firebase_core/firebase_core.dart';

/// Firebase connection settings.
///
/// Option A (recommended): run `flutterfire configure` — it overwrites this file
/// with your project's values and you are done.
///
/// Option B: keep this file and pass the values at build time:
///   flutter run --dart-define-from-file=firebase.env.json
/// (see firebase.env.example.json in the project root).
///
/// If no project id is given the app runs in DEMO mode (in-memory sample data).
class DefaultFirebaseOptions {
  static const _apiKey = String.fromEnvironment('FIREBASE_API_KEY');
  static const _appId = String.fromEnvironment('FIREBASE_APP_ID');
  static const _senderId = String.fromEnvironment('FIREBASE_MESSAGING_SENDER_ID');
  static const _projectId = String.fromEnvironment('FIREBASE_PROJECT_ID');
  static const _storageBucket = String.fromEnvironment('FIREBASE_STORAGE_BUCKET');
  static const _webAppId = String.fromEnvironment('FIREBASE_WEB_APP_ID');
  static const _authDomain = String.fromEnvironment('FIREBASE_AUTH_DOMAIN');

  static bool get isConfigured => _projectId.isNotEmpty && _apiKey.isNotEmpty && _appId.isNotEmpty;

  static FirebaseOptions currentPlatform({bool web = false}) => FirebaseOptions(
        apiKey: _apiKey,
        appId: web && _webAppId.isNotEmpty ? _webAppId : _appId,
        messagingSenderId: _senderId,
        projectId: _projectId,
        storageBucket: _storageBucket.isEmpty ? null : _storageBucket,
        authDomain: _authDomain.isEmpty ? null : _authDomain,
      );
}
