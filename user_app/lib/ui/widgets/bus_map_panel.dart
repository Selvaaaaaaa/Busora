import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

import '../../config/app_config.dart';
import '../../models/bus_location.dart';
import 'section_card.dart';

class BusMapPanel extends StatelessWidget {
  const BusMapPanel({
    super.key,
    required this.locations,
    this.selectedBusId,
    this.height = 320,
  });

  final List<BusLocation> locations;
  final String? selectedBusId;
  final double height;

  @override
  Widget build(BuildContext context) {
    final showFallback = kIsWeb && !AppConfig.enableWebGoogleMaps;
    final validLocations = locations
        .where(
          (location) =>
              location.busId.isNotEmpty &&
              location.latitude >= -90 &&
              location.latitude <= 90 &&
              location.longitude >= -180 &&
              location.longitude <= 180,
        )
        .toList(growable: false);

    if (validLocations.isEmpty) {
      return SectionCard(
        child: SizedBox(
          height: height,
          child: const Center(
            child: Text('No valid live bus coordinates available yet.'),
          ),
        ),
      );
    }

    if (showFallback) {
      return SectionCard(
        child: SizedBox(
          height: height,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Text(
                'Map preview fallback',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: 12),
              Expanded(
                child: ListView.separated(
                  itemCount: validLocations.length,
                  separatorBuilder: (_, index) => const Divider(height: 1),
                  itemBuilder: (context, index) {
                    final location = validLocations[index];
                    return ListTile(
                      leading: Icon(
                        location.busId == selectedBusId
                            ? Icons.location_on_rounded
                            : Icons.location_searching_rounded,
                      ),
                      title: Text(location.busId),
                      subtitle: Text(
                        '${location.latitude.toStringAsFixed(5)}, ${location.longitude.toStringAsFixed(5)}',
                      ),
                      trailing: Text(location.isFresh ? 'Active' : 'Inactive'),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      );
    }

    final highlighted = validLocations.firstWhere(
      (location) => location.busId == selectedBusId,
      orElse: () => validLocations.first,
    );

    return SectionCard(
      padding: const EdgeInsets.all(8),
      child: SizedBox(
        height: height,
        child: GoogleMap(
          initialCameraPosition: CameraPosition(
            target: LatLng(highlighted.latitude, highlighted.longitude),
            zoom: 13,
          ),
          markers: validLocations
              .map(
                (location) => Marker(
                  markerId: MarkerId(location.busId),
                  position: LatLng(location.latitude, location.longitude),
                  infoWindow: InfoWindow(
                    title: location.busId,
                    snippet: location.isFresh ? 'Active' : 'Inactive',
                  ),
                  icon: BitmapDescriptor.defaultMarkerWithHue(
                    location.isFresh
                        ? BitmapDescriptor.hueGreen
                        : BitmapDescriptor.hueOrange,
                  ),
                ),
              )
              .toSet(),
        ),
      ),
    );
  }
}
