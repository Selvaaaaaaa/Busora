import 'package:geolocator/geolocator.dart';
import 'dart:io';

enum TrackingPermissionStatus {
  granted,
  serviceDisabled,
  denied,
  deniedForever,
  whileInUseOnly,
}

class TrackingPermissionResult {
  const TrackingPermissionResult(this.status, this.message);

  final TrackingPermissionStatus status;
  final String message;

  bool get isGranted => status == TrackingPermissionStatus.granted;
  bool get requiresSettings =>
      status == TrackingPermissionStatus.deniedForever ||
      status == TrackingPermissionStatus.whileInUseOnly;
}

class LocationService {
  static const int defaultTrackingIntervalSeconds = 5;
  static const double defaultDistanceFilterMeters = 10;

  /// One-time location fetch
  static Future<Position> getCurrentLocation() async {
    final result = await ensureTrackingReady();
    if (!result.isGranted) {
      throw Exception(result.message);
    }
    final settings = _buildLocationSettings(
      intervalSeconds: defaultTrackingIntervalSeconds,
      distanceFilterMeters: defaultDistanceFilterMeters,
      allowBackgroundUpdates: false,
    );
    return await Geolocator.getCurrentPosition(locationSettings: settings);
  }

  /// Stream of location updates (for real-time tracking)
  /// [intervalSeconds]: minimum time between updates
  /// [distanceFilterMeters]: minimum distance (in meters) to trigger update
  static Stream<Position> getLocationStream({
    int intervalSeconds = defaultTrackingIntervalSeconds,
    double distanceFilterMeters = defaultDistanceFilterMeters,
    bool allowBackgroundUpdates = false,
  }) async* {
    final result =
        await ensureTrackingReady(requestAlways: allowBackgroundUpdates);
    if (!result.isGranted) {
      throw Exception(result.message);
    }
    final settings = _buildLocationSettings(
      intervalSeconds: intervalSeconds,
      distanceFilterMeters: distanceFilterMeters,
      allowBackgroundUpdates: allowBackgroundUpdates,
    );
    yield* Geolocator.getPositionStream(locationSettings: settings);
  }

  static Future<TrackingPermissionResult> ensureTrackingReady({
    bool requestAlways = false,
  }) async {
    final serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      return const TrackingPermissionResult(
        TrackingPermissionStatus.serviceDisabled,
        'Turn on device location services to start sharing.',
      );
    }

    LocationPermission permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied) {
        return const TrackingPermissionResult(
          TrackingPermissionStatus.denied,
          'Location permission was denied. Please allow location access to continue.',
        );
      }
    }

    if (permission == LocationPermission.deniedForever) {
      return const TrackingPermissionResult(
        TrackingPermissionStatus.deniedForever,
        'Location permission is permanently denied. Open app settings and choose Allow all the time.',
      );
    }

    if (requestAlways &&
        Platform.isAndroid &&
        permission != LocationPermission.always) {
      permission = await Geolocator.requestPermission();
      if (permission != LocationPermission.always) {
        return const TrackingPermissionResult(
          TrackingPermissionStatus.whileInUseOnly,
          'Background tracking needs Allow all the time location access on Android.',
        );
      }
    }

    return const TrackingPermissionResult(
      TrackingPermissionStatus.granted,
      'Location permission granted.',
    );
  }

  static LocationSettings _buildLocationSettings({
    required int intervalSeconds,
    required double distanceFilterMeters,
    required bool allowBackgroundUpdates,
  }) {
    if (Platform.isAndroid) {
      return AndroidSettings(
        accuracy: LocationAccuracy.bestForNavigation,
        distanceFilter: distanceFilterMeters.toInt(),
        intervalDuration: Duration(seconds: intervalSeconds),
      );
    }

    if (Platform.isIOS) {
      return AppleSettings(
        accuracy: LocationAccuracy.bestForNavigation,
        distanceFilter: distanceFilterMeters.toInt(),
        pauseLocationUpdatesAutomatically: false,
        showBackgroundLocationIndicator: allowBackgroundUpdates,
      );
    }

    return LocationSettings(
      accuracy: LocationAccuracy.high,
      distanceFilter: distanceFilterMeters.toInt(),
    );
  }
}
