import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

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

    final highlighted = validLocations.firstWhere(
      (location) => location.busId == selectedBusId,
      orElse: () => validLocations.first,
    );

    return SectionCard(
      padding: const EdgeInsets.all(8),
      child: SizedBox(
        height: height,
        child: FlutterMap(
          options: MapOptions(
            initialCenter: LatLng(highlighted.latitude, highlighted.longitude),
            initialZoom: 13,
          ),
          children: <Widget>[
            TileLayer(
              urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
              userAgentPackageName: 'com.busora.user_app',
            ),
            MarkerLayer(
              markers: validLocations
                  .map(
                    (location) => Marker(
                      width: 120,
                      height: 48,
                      point: LatLng(location.latitude, location.longitude),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          Icon(
                            Icons.location_on_rounded,
                            size: 28,
                            color: location.isFresh
                                ? Colors.green.shade600
                                : Colors.orange.shade700,
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.72),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              location.busId,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ),
                  )
                  .toList(growable: false),
            ),
          ],
        ),
      ),
    );
  }
}
