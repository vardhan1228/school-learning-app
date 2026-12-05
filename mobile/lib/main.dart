// Vins Spark on phones (the user asked for a Flutter phone app, 2026-12-04): the web app at
// school-learning-app.awscloud77777.workers.dev in a full-screen web view, so lessons, Tara, the Overview and the teacher
// pages are the same as on the web and stay up to date with every deploy. Around it, what a phone
// app needs: a splash with the logo while the first page loads, a screen to try again when there's
// no internet, the back button going back a page, the microphone (and camera) for talking to Tara
// and teachers' photos, a photo picker for file fields on Android, links to other sites and apps
// opening outside, and saving the progress card picture through the share sheet.
import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';

const site = 'school-learning-app.awscloud77777.workers.dev';
final home = Uri.https(site, '/');
const purple = Color(0xFF6B3FE0);
const ink = Color(0xFF3A3170);

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.white,
      statusBarIconBrightness: Brightness.dark,
      statusBarBrightness: Brightness.light,
    ),
  );
  runApp(const VinsSparkApp());
}

class VinsSparkApp extends StatelessWidget {
  const VinsSparkApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Vins Spark',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: purple)),
      home: const SparkHome(),
    );
  }
}

class SparkHome extends StatefulWidget {
  const SparkHome({super.key});

  @override
  State<SparkHome> createState() => _SparkHomeState();
}

class _SparkHomeState extends State<SparkHome> {
  late final WebViewController web;
  int progress = 0;
  // The splash shows until the first page has loaded; the offline screen when a page can't load.
  bool starting = true;
  bool offline = false;

  @override
  void initState() {
    super.initState();
    final PlatformWebViewControllerCreationParams params = WebViewPlatform.instance is WebKitWebViewPlatform
        ? WebKitWebViewControllerCreationParams(
            allowsInlineMediaPlayback: true,
            // Tara talks as soon as a lesson opens, without a tap first.
            mediaTypesRequiringUserAction: const <PlaybackMediaTypes>{},
          )
        : const PlatformWebViewControllerCreationParams();
    web = WebViewController.fromPlatformCreationParams(params, onPermissionRequest: _permission)
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(Colors.white)
      // The page hands files it would download (the progress card picture) to the app.
      ..addJavaScriptChannel('VinsSparkApp', onMessageReceived: _message)
      ..setNavigationDelegate(
        NavigationDelegate(
          onProgress: (p) => setState(() => progress = p),
          onPageFinished: (_) => setState(() => starting = false),
          onWebResourceError: (e) {
            // A failed picture or script doesn't stop the page; a failed page does. (-999 is a
            // navigation the app stopped itself, like a link that opened outside.)
            if ((e.isForMainFrame ?? true) && e.errorCode != -999) setState(() => offline = true);
          },
          onNavigationRequest: _navigate,
        ),
      );
    final platform = web.platform;
    if (platform is AndroidWebViewController) {
      platform.setMediaPlaybackRequiresUserGesture(false);
      platform.setOnShowFileSelector(_pickFiles);
    }
    _start();
  }

  // The page knows it's in the app from the end of the user agent ("VinsSparkApp/1.0").
  Future<void> _start() async {
    final agent = await web.getUserAgent();
    await web.setUserAgent('${agent ?? ''} VinsSparkApp/1.0'.trim());
    await web.loadRequest(home);
  }

  Future<void> _retry() async {
    setState(() {
      offline = false;
      progress = 0;
    });
    final now = await web.currentUrl();
    final uri = now == null ? null : Uri.tryParse(now);
    await web.loadRequest(uri != null && uri.host == site ? uri : home);
  }

  // Vins Spark's own pages open here; anything else (other sites, phone numbers, email, WhatsApp)
  // opens in the phone's browser or app.
  Future<NavigationDecision> _navigate(NavigationRequest request) async {
    final uri = Uri.tryParse(request.url);
    if (uri == null) return NavigationDecision.prevent;
    if (!request.isMainFrame || uri.host == site || const {'about', 'blob', 'data'}.contains(uri.scheme)) {
      return NavigationDecision.navigate;
    }
    await launchUrl(uri, mode: LaunchMode.externalApplication);
    return NavigationDecision.prevent;
  }

  // The microphone (talking to Tara) and the camera. Android asks the child or parent once, here;
  // iOS asks by itself, with the words in Info.plist.
  Future<void> _permission(WebViewPermissionRequest request) async {
    if (Platform.isAndroid) {
      final wanted = [
        if (request.types.contains(WebViewPermissionResourceType.microphone)) Permission.microphone,
        if (request.types.contains(WebViewPermissionResourceType.camera)) Permission.camera,
      ];
      final results = await wanted.request();
      if (!results.values.every((s) => s.isGranted)) {
        await request.deny();
        _say('Allow the microphone for Vins Spark in Settings to talk to Tara.');
        return;
      }
    }
    await request.grant();
  }

  // A file field on Android (a teacher adding a student's photo): take a photo or pick one.
  Future<List<String>> _pickFiles(FileSelectorParams params) async {
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.photo_camera_outlined),
              title: const Text('Take a photo'),
              onTap: () => Navigator.pop(context, ImageSource.camera),
            ),
            ListTile(
              leading: const Icon(Icons.photo_library_outlined),
              title: const Text('Choose from photos'),
              onTap: () => Navigator.pop(context, ImageSource.gallery),
            ),
          ],
        ),
      ),
    );
    if (source == null) return [];
    final file = await ImagePicker().pickImage(source: source, maxWidth: 2000, imageQuality: 90);
    return file == null ? [] : [Uri.file(file.path).toString()];
  }

  // {"type": "save", "name": "Riya Sharma - progress card.png", "data": "data:image/png;base64,…"}
  Future<void> _message(JavaScriptMessage message) async {
    try {
      final m = jsonDecode(message.message) as Map<String, dynamic>;
      if (m['type'] != 'save') return;
      final data = m['data'] as String;
      final name = (m['name'] as String).replaceAll(RegExp(r'[\\/:*?"<>|]'), '-');
      final file = File('${(await getTemporaryDirectory()).path}/$name');
      await file.writeAsBytes(base64Decode(data.substring(data.indexOf(',') + 1)));
      await SharePlus.instance.share(ShareParams(files: [XFile(file.path)], subject: name));
    } catch (_) {
      _say("Couldn't save the picture. Please try again.");
    }
  }

  void _say(String text) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _back() async {
    if (await web.canGoBack()) {
      await web.goBack();
    } else {
      await SystemNavigator.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: Scaffold(
        backgroundColor: Colors.white,
        body: SafeArea(
          bottom: false,
          child: Stack(
            children: [
              WebViewWidget(controller: web),
              if (!starting && progress < 100)
                Positioned(
                  top: 0,
                  left: 0,
                  right: 0,
                  child: LinearProgressIndicator(value: progress / 100, minHeight: 3, color: purple, backgroundColor: Colors.transparent),
                ),
              if (offline) Offline(onRetry: _retry) else if (starting) const Splash(),
            ],
          ),
        ),
      ),
    );
  }
}

class Splash extends StatelessWidget {
  const Splash({super.key});

  @override
  Widget build(BuildContext context) {
    return const ColoredBox(
      color: Colors.white,
      child: Center(
        child: Padding(
          padding: EdgeInsets.all(40),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Image(image: AssetImage('assets/vins-spark-logo.png'), width: 280),
              SizedBox(height: 32),
              SizedBox(width: 28, height: 28, child: CircularProgressIndicator(strokeWidth: 3, color: purple)),
            ],
          ),
        ),
      ),
    );
  }
}

class Offline extends StatelessWidget {
  const Offline({super.key, required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: Colors.white,
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Image(image: AssetImage('assets/vins-spark-logo.png'), width: 200),
              const SizedBox(height: 36),
              const Icon(Icons.wifi_off_rounded, size: 48, color: purple),
              const SizedBox(height: 12),
              const Text(
                'No internet',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: ink),
              ),
              const SizedBox(height: 8),
              const Text(
                'Vins Spark needs the internet to talk to Tara and save your stars. Check the Wi-Fi or mobile data, then try again.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 16, height: 1.4, color: Color(0xFF6C6893)),
              ),
              const SizedBox(height: 24),
              FilledButton.icon(
                onPressed: onRetry,
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('Try again'),
                style: FilledButton.styleFrom(
                  backgroundColor: purple,
                  padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 14),
                  textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
