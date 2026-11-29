import 'package:geolocator/geolocator.dart';

enum LocationSource { gps, fallback }

class LocationResult {
  final double lat;
  final double lng;
  final LocationSource source;
  final String? message;
  const LocationResult(this.lat, this.lng, this.source, [this.message]);
}

/// Reads the device location through Google Play location services (Android)
/// via the geolocator plugin. Falls back to a default point when denied/off.
class LocationService {
  Future<LocationResult> current({required double fallbackLat, required double fallbackLng}) async {
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        return LocationResult(fallbackLat, fallbackLng, LocationSource.fallback, 'location_off');
      }
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        return LocationResult(fallbackLat, fallbackLng, LocationSource.fallback, 'permission_denied');
      }
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.medium,
          timeLimit: Duration(seconds: 15),
        ),
      );
      return LocationResult(pos.latitude, pos.longitude, LocationSource.gps);
    } catch (e) {
      return LocationResult(fallbackLat, fallbackLng, LocationSource.fallback, e.toString());
    }
  }

  Future<void> openSettings() => Geolocator.openLocationSettings();
}
