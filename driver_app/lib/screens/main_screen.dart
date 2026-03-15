import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';
import 'dart:async';

import '../services/api_service.dart';
import '../services/driver_location_ws_service.dart';
import '../services/location_service.dart';
import '../services/session_service.dart';

void _logout(BuildContext context) async {
  await SessionService.clearSession();
  Navigator.pushReplacementNamed(context, '/login');
}

class MainScreen extends StatefulWidget {
  final String? userId;
  const MainScreen({super.key, this.userId});

  @override
  State<MainScreen> createState() => _MainScreenState();
}

class _MainScreenState extends State<MainScreen> {
  bool _updating = false;
  bool _online = false;
  StreamSubscription<Position>? _locationSubscription;
  String? _status;
  DriverLocationWebSocketService? _wsService;
  String? _currentDriverId;
  String? _currentBusId;
  final List<Map<String, dynamic>> _pendingLocations = [];
  bool _wsConnected = false;

  double _safeSpeed(double speed) {
    if (!speed.isFinite || speed < 0) return 0.0;
    return speed;
  }

  Future<String?> _resolveAssignedBusId(String userId) async {
    if (_currentBusId != null && _currentBusId!.isNotEmpty) {
      return _currentBusId;
    }
    final assignedBus = await ApiService.getAssignedBusForUser(userId)
        .timeout(const Duration(seconds: 10), onTimeout: () => null);
    final busId = assignedBus?['id']?.toString();
    if (busId != null && busId.isNotEmpty) {
      _currentBusId = busId;
      return busId;
    }
    return null;
  }

  Future<bool> _syncLocationOverHttp({
    required String userId,
    required double latitude,
    required double longitude,
    required double speed,
    required int timestamp,
  }) async {
    final busId = await _resolveAssignedBusId(userId);
    if (busId == null) return false;
    final token = await SessionService.getToken();
    final response = await ApiService.updateLocation(
      busId: busId,
      latitude: latitude,
      longitude: longitude,
      driverId: userId,
      speed: speed,
      timestamp: timestamp,
      token: token,
    );
    return response.statusCode >= 200 && response.statusCode < 300;
  }

  Future<void> _sendLocation() async {
    if (!_online) {
      setState(() {
        _status = 'You are offline. Go online to update location.';
      });
      return;
    }
    if (!mounted) return;
    setState(() {
      _status = 'Updating location...';
    });
    try {
      final pos = await LocationService.getCurrentLocation().timeout(
          const Duration(seconds: 10),
          onTimeout: () => throw Exception('Location timeout'));
      final userId = widget.userId;
      if (userId == null || userId.isEmpty) {
        setState(() {
          _status = 'User ID missing.';
        });
        return;
      }
      final assignedBus = await ApiService.getAssignedBusForUser(userId)
          .timeout(const Duration(seconds: 10), onTimeout: () => null);
      if (assignedBus == null) {
        setState(() {
          _status = 'No bus assigned or request timed out.';
        });
        return;
      }
      _currentDriverId = userId;
      _currentBusId = assignedBus['id']?.toString();
      final safeSpeed = _safeSpeed(pos.speed);
      final timestamp = DateTime.now().toUtc().millisecondsSinceEpoch;
      final data = {
        'latitude': pos.latitude,
        'longitude': pos.longitude,
        'speed': safeSpeed,
        'driver_id': userId,
        'timestamp': timestamp,
      };
      bool sentOverHttp = false;
      try {
        sentOverHttp = await _syncLocationOverHttp(
          userId: userId,
          latitude: pos.latitude,
          longitude: pos.longitude,
          speed: safeSpeed,
          timestamp: timestamp,
        );
      } catch (_) {
        sentOverHttp = false;
      }
      if (_wsService != null && _wsConnected) {
        _wsService!.sendLocation(
          latitude: pos.latitude,
          longitude: pos.longitude,
          speed: safeSpeed,
          driverId: userId,
          timestamp: timestamp,
        );
        setState(() {
          _status = sentOverHttp
              ? 'Location sent (ws + api)!'
              : 'Location sent (ws)!';
        });
      } else {
        _pendingLocations.add(data);
        setState(() {
          _status = sentOverHttp
              ? 'WebSocket unavailable. Location sent (api).'
              : 'No connection. Location buffered.';
        });
      }
    } on TimeoutException catch (_) {
      if (!mounted) return;
      setState(() {
        _status =
            'Error: Operation timed out. Please check your network or GPS.';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _status = 'Error: $e';
      });
    }
  }

  void _startUpdates() async {
    if (!_online) {
      setState(() {
        _status = 'You are offline. Go online to start updates.';
      });
      return;
    }
    if (_updating) return;
    setState(() {
      _updating = true;
      _status = 'Started auto updates.';
    });
    final userId = widget.userId;
    if (userId == null || userId.isEmpty) {
      setState(() {
        _status = 'User ID missing.';
      });
      return;
    }
    try {
      final assignedBus = await ApiService.getAssignedBusForUser(userId)
          .timeout(const Duration(seconds: 10), onTimeout: () => null);
      if (assignedBus == null) {
        setState(() {
          _status = 'No bus assigned or request timed out.';
        });
        return;
      }
      final busId = assignedBus['id'];
      _currentDriverId = userId;
      _currentBusId = busId?.toString();
      _wsService = DriverLocationWebSocketService();
      _wsService!.connect(busId, onConnected: () {
        setState(() {
          _wsConnected = true;
          _status = 'WebSocket connected.';
        });
        for (final data in _pendingLocations) {
          _wsService!.sendLocation(
            latitude: data['latitude'],
            longitude: data['longitude'],
            speed: data['speed'],
            driverId: data['driver_id'],
            timestamp: data['timestamp'] as int?,
          );
        }
        _pendingLocations.clear();
      }, onError: (e) {
        setState(() {
          _wsConnected = false;
          _status = 'WebSocket error: $e';
        });
      });
      _locationSubscription =
          LocationService.getLocationStream(distanceFilterMeters: 10).listen(
        (pos) async {
          final safeSpeed = _safeSpeed(pos.speed);
          final timestamp = DateTime.now().toUtc().millisecondsSinceEpoch;
          final data = {
            'latitude': pos.latitude,
            'longitude': pos.longitude,
            'speed': safeSpeed,
            'driver_id': _currentDriverId,
            'timestamp': timestamp,
          };
          bool sentOverHttp = false;
          final driverId = _currentDriverId;
          if (driverId != null && driverId.isNotEmpty) {
            try {
              sentOverHttp = await _syncLocationOverHttp(
                userId: driverId,
                latitude: pos.latitude,
                longitude: pos.longitude,
                speed: safeSpeed,
                timestamp: timestamp,
              );
            } catch (_) {
              sentOverHttp = false;
            }
          }
          if (_wsService != null && _wsConnected) {
            _wsService!.sendLocation(
              latitude: pos.latitude,
              longitude: pos.longitude,
              speed: safeSpeed,
              driverId: _currentDriverId ?? '',
              timestamp: timestamp,
            );
            setState(() {
              _status = sentOverHttp
                  ? 'Location sent (ws + api, auto)!'
                  : 'Location sent (ws, auto)!';
            });
          } else {
            _pendingLocations.add(data);
            setState(() {
              _status = sentOverHttp
                  ? 'WebSocket unavailable. Location sent (api).'
                  : 'No connection. Location buffered.';
            });
          }
        },
        onError: (e) {
          if (!mounted) return;
          setState(() {
            _status = 'Location stream error: $e';
          });
        },
      );
    } on TimeoutException catch (_) {
      setState(() {
        _status = 'Error: Operation timed out. Please check your network.';
      });
    } catch (e) {
      setState(() {
        _status = 'Error: $e';
      });
    }
  }

  void _stopUpdates() {
    setState(() {
      _updating = false;
      _status = 'Stopped auto updates.';
    });
    _locationSubscription?.cancel();
    _locationSubscription = null;
    _wsService?.disconnect();
    _wsService = null;
    _wsConnected = false;
    _currentDriverId = null;
    _currentBusId = null;
    _pendingLocations.clear();
  }

  Future<void> _toggleOnline(bool value) async {
    final userId = widget.userId;
    if (userId == null || userId.isEmpty) {
      setState(() {
        _status = 'User ID missing.';
      });
      return;
    }
    setState(() {
      _status = value ? 'Going online...' : 'Going offline...';
    });
    final success =
        await ApiService.updateDriverStatus(userId: userId, online: value);
    setState(() {
      _online = value && success;
      _status = _online ? 'You are online.' : 'You are offline.';
      if (!success) _status = 'Failed to update status.';
      if (!_online) _updating = false;
    });
    if (!_online) _stopUpdates();
  }

  @override
  void dispose() {
    _locationSubscription?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final horizontalPadding = media.size.width < 360 ? 16.0 : 24.0;
    return Scaffold(
      appBar: AppBar(
        title: Text('Driver Dashboard',
            style: Theme.of(context).textTheme.headlineMedium),
        centerTitle: true,
        elevation: 0,
      ),
      body: PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, result) async {
          if (!didPop) await SystemNavigator.pop();
        },
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              child: Padding(
                padding: EdgeInsets.symmetric(
                    horizontal: horizontalPadding, vertical: 24),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 520),
                  child: Card(
                    elevation: 3,
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(28)),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                          vertical: 32, horizontal: 24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Icon(Icons.dashboard,
                              size: 56,
                              color: Theme.of(context).colorScheme.primary,
                              semanticLabel: 'Dashboard Icon'),
                          const SizedBox(height: 20),
                          Text('Welcome to your Dashboard',
                              style: Theme.of(context).textTheme.headlineMedium,
                              textAlign: TextAlign.center),
                          const SizedBox(height: 20),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Switch.adaptive(
                                value: _online,
                                onChanged: (val) => _toggleOnline(val),
                                activeTrackColor:
                                    Theme.of(context).colorScheme.primary,
                              ),
                              const SizedBox(width: 8),
                              Text(
                                _online ? 'Online' : 'Offline',
                                style: TextStyle(
                                  color: _online ? Colors.green : Colors.red,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 16,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          LayoutBuilder(
                            builder: (context, constraints) {
                              const spacing = 12.0;
                              final columns =
                                  constraints.maxWidth < 360 ? 2 : 3;
                              final itemWidth = (constraints.maxWidth -
                                      spacing * (columns - 1)) /
                                  columns;
                              return Wrap(
                                spacing: spacing,
                                runSpacing: spacing,
                                children: [
                                  _QuickAccessButton(
                                    icon: Icons.person,
                                    label: 'Profile',
                                    onTap: () => Navigator.pushNamed(
                                        context, '/profile'),
                                    size: itemWidth,
                                  ),
                                  _QuickAccessButton(
                                    icon: Icons.directions_bus,
                                    label: 'Bus Info',
                                    onTap: () => Navigator.pushNamed(
                                        context, '/bus_info',
                                        arguments: widget.userId ?? ''),
                                    size: itemWidth,
                                  ),
                                  _QuickAccessButton(
                                    icon: Icons.feedback,
                                    label: 'Feedback',
                                    onTap: () => Navigator.pushNamed(
                                        context, '/feedback'),
                                    size: itemWidth,
                                  ),
                                  _QuickAccessButton(
                                    icon: Icons.warning,
                                    label: 'SOS',
                                    onTap: () =>
                                        Navigator.pushNamed(context, '/sos'),
                                    size: itemWidth,
                                  ),
                                  _QuickAccessButton(
                                    icon: Icons.report,
                                    label: 'Incident',
                                    onTap: () => Navigator.pushNamed(
                                        context, '/incident'),
                                    size: itemWidth,
                                  ),
                                  _QuickAccessButton(
                                    icon: Icons.notifications,
                                    label: 'Notifications',
                                    onTap: () => Navigator.pushNamed(
                                        context, '/notifications'),
                                    size: itemWidth,
                                  ),
                                  _QuickAccessButton(
                                    icon: Icons.bar_chart,
                                    label: 'Performance',
                                    onTap: () => Navigator.pushNamed(
                                        context, '/performance'),
                                    size: itemWidth,
                                  ),
                                  _QuickAccessButton(
                                    icon: Icons.help,
                                    label: 'Help',
                                    onTap: () =>
                                        Navigator.pushNamed(context, '/help'),
                                    size: itemWidth,
                                  ),
                                  _QuickAccessButton(
                                    icon: Icons.settings,
                                    label: 'Settings',
                                    onTap: () => Navigator.pushNamed(
                                        context, '/settings'),
                                    size: itemWidth,
                                  ),
                                ],
                              );
                            },
                          ),
                          const SizedBox(height: 32),
                          ElevatedButton.icon(
                            icon: Icon(
                                _updating ? Icons.pause : Icons.play_arrow),
                            label: Text(_updating
                                ? 'Stop Auto Updates'
                                : 'Start Auto Updates'),
                            onPressed: !_online
                                ? null
                                : (_updating ? _stopUpdates : _startUpdates),
                            style: Theme.of(context)
                                .elevatedButtonTheme
                                .style
                                ?.copyWith(
                                  minimumSize: WidgetStateProperty.all(
                                      const Size.fromHeight(48)),
                                ),
                          ),
                          const SizedBox(height: 16),
                          ElevatedButton.icon(
                            icon: const Icon(Icons.location_on),
                            label: const Text('Manual Location Update'),
                            onPressed: !_online ? null : _sendLocation,
                            style: Theme.of(context)
                                .elevatedButtonTheme
                                .style
                                ?.copyWith(
                                  minimumSize: WidgetStateProperty.all(
                                      const Size.fromHeight(48)),
                                ),
                          ),
                          const SizedBox(height: 16),
                          AnimatedSwitcher(
                            duration: const Duration(milliseconds: 300),
                            child: _status != null
                                ? Text(_status!,
                                    key: ValueKey(_status),
                                    style:
                                        Theme.of(context).textTheme.bodyLarge)
                                : const SizedBox.shrink(),
                          ),
                          const SizedBox(height: 32),
                          ElevatedButton.icon(
                            icon: const Icon(Icons.logout),
                            label: const Text('Logout'),
                            onPressed: () => _logout(context),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: Colors.red,
                              foregroundColor: Colors.white,
                              minimumSize: const Size.fromHeight(48),
                              shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(16)),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _QuickAccessButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final double size;
  const _QuickAccessButton(
      {required this.icon,
      required this.label,
      required this.onTap,
      required this.size});

  @override
  Widget build(BuildContext context) {
    final iconSize = (size * 0.36).clamp(22.0, 32.0);
    final fontSize = (size * 0.16).clamp(11.0, 14.0);
    return Material(
      color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.08),
      borderRadius: BorderRadius.circular(20),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: SizedBox(
          width: size,
          height: size,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon,
                  size: iconSize, color: Theme.of(context).colorScheme.primary),
              const SizedBox(height: 8),
              Text(
                label,
                textAlign: TextAlign.center,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context)
                    .textTheme
                    .bodyMedium
                    ?.copyWith(fontSize: fontSize),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
