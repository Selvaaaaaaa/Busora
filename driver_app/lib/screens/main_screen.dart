import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'dart:async';
import 'package:geolocator/geolocator.dart';
import 'package:provider/provider.dart';

import '../services/api_service.dart';
import '../services/app_settings_service.dart';
import '../services/driver_background_service.dart';
import '../services/location_service.dart';
import '../services/session_service.dart';
import '../services/battery_service.dart'; // ✅ NEW

void _logout(BuildContext context) async {
  await DriverBackgroundService.stopTracking();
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
  String? _status;
  String? _currentBusId;
  int _batteryLevel = 100; // ✅ NEW
  Timer? _batteryTimer; // ✅ NEW

  @override
  void initState() {
    super.initState();
    _restoreTrackingState();
    _loadBattery(); // ✅ NEW
    // Refresh battery display every 60 seconds
    _batteryTimer = Timer.periodic(
      // ✅ NEW
      const Duration(seconds: 60),
      (_) => _loadBattery(),
    );
  }

  // ✅ NEW
  Future<void> _loadBattery() async {
    final level = await BatteryService.getBatteryLevel();
    if (!mounted) return;
    setState(() => _batteryLevel = level);
  }

  // ✅ NEW — battery icon color helper
  Color _batteryColor() {
    if (_batteryLevel <= 15) return Colors.red;
    if (_batteryLevel <= 20) return Colors.orange;
    return Colors.green;
  }

  // ✅ NEW — battery icon helper
  IconData _batteryIcon() {
    if (_batteryLevel <= 15) return Icons.battery_alert;
    if (_batteryLevel <= 20) return Icons.battery_2_bar;
    if (_batteryLevel <= 50) return Icons.battery_4_bar;
    return Icons.battery_full;
  }

  @override
  void dispose() {
    _batteryTimer?.cancel(); // ✅ NEW
    super.dispose();
  }

  Future<void> _restoreTrackingState() async {
    final isOnline = await SessionService.isDriverOnline();
    final savedConfig = await SessionService.getBackgroundTrackingConfig();
    final running = await DriverBackgroundService.isRunning();
    if (!mounted) return;
    setState(() {
      _online = isOnline;
      _updating = isOnline && (running || (savedConfig['enabled'] == true));
      if (_updating) {
        _status = 'Background sharing is active.';
        _currentBusId = savedConfig['busId']?.toString();
      } else {
        _status = _online ? 'You are online.' : 'You are offline.';
      }
    });

    if (!isOnline && (running || savedConfig['enabled'] == true)) {
      await DriverBackgroundService.stopTracking();
    }
  }

  Future<void> _showPermissionDialog({
    required String title,
    required String message,
    bool openSettings = false,
    bool openLocationSettings = false,
  }) async {
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: Text(message),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Close'),
          ),
          if (openSettings)
            FilledButton(
              onPressed: () async {
                Navigator.of(context).pop();
                await Geolocator.openAppSettings();
              },
              child: const Text('Open Settings'),
            ),
          if (openLocationSettings)
            FilledButton(
              onPressed: () async {
                Navigator.of(context).pop();
                await Geolocator.openLocationSettings();
              },
              child: const Text('Open Location'),
            ),
        ],
      ),
    );
  }

  Future<bool> _prepareBackgroundSharing() async {
    final permissionResult =
        await LocationService.ensureTrackingReady(requestAlways: true);
    if (!permissionResult.isGranted) {
      await _showPermissionDialog(
        title: 'Location Permission Needed',
        message: permissionResult.message,
        openSettings: permissionResult.requiresSettings,
        openLocationSettings:
            permissionResult.status == TrackingPermissionStatus.serviceDisabled,
      );
      if (!mounted) return false;
      setState(() {
        _status = permissionResult.message;
      });
      return false;
    }

    final notificationGranted =
        await DriverBackgroundService.requestNotificationPermission();
    if (!notificationGranted) {
      await _showPermissionDialog(
        title: 'Notifications Needed',
        message:
            'Android requires notifications so the foreground tracking service can stay active in the background.',
        openSettings: true,
      );
      if (!mounted) return false;
      setState(() {
        _status = 'Notification permission is required for background sharing.';
      });
      return false;
    }

    return true;
  }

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
      _currentBusId = assignedBus['id']?.toString();
      final safeSpeed = _safeSpeed(pos.speed);
      final timestamp = DateTime.now().toUtc().millisecondsSinceEpoch;
      final sentOverHttp = await _syncLocationOverHttp(
        userId: userId,
        latitude: pos.latitude,
        longitude: pos.longitude,
        speed: safeSpeed,
        timestamp: timestamp,
      );
      setState(() {
        _status = sentOverHttp
            ? 'Location sent successfully.'
            : 'Location update failed. Please try again.';
      });
    } on TimeoutException catch (_) {
      if (!mounted) return;
      setState(() {
        _status = 'Error: Operation timed out. Check your network or GPS.';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _status = 'Error: $e';
      });
    }
  }

  Future<void> _startUpdates() async {
    if (!_online) {
      setState(() {
        _status = 'You are offline. Go online to start updates.';
      });
      return;
    }
    if (_updating) return;

    final userId = widget.userId;
    if (userId == null || userId.isEmpty) {
      setState(() {
        _status = 'User ID missing.';
      });
      return;
    }

    final ready = await _prepareBackgroundSharing();
    if (!ready) return;

    try {
      final busId = await _resolveAssignedBusId(userId);
      if (busId == null) {
        setState(() {
          _status = 'No bus assigned or request timed out.';
        });
        return;
      }
      final appSettings = context.read<AppSettingsService>();
      await DriverBackgroundService.startTracking(
        userId: userId,
        busId: busId,
        intervalSeconds: appSettings.locationIntervalSeconds,
      );
      if (!mounted) return;
      setState(() {
        _updating = true;
        _currentBusId = busId;
        _status = 'Background sharing started.';
      });
    } on TimeoutException catch (_) {
      setState(() {
        _status = 'Error: Operation timed out. Check your network.';
      });
    } catch (e) {
      setState(() {
        _status = 'Error: $e';
      });
    }
  }

  Future<void> _stopUpdates() async {
    await DriverBackgroundService.stopTracking();
    if (!mounted) return;
    setState(() {
      _updating = false;
      _status = 'Background sharing stopped.';
    });
    _currentBusId = null;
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
    final effectiveOnline = value && success;
    await SessionService.setDriverOnline(effectiveOnline);
    setState(() {
      _online = effectiveOnline;
      _status = _online ? 'You are online.' : 'You are offline.';
      if (!success) _status = 'Failed to update status.';
      if (!_online) _updating = false;
    });
    if (!_online) {
      await _stopUpdates();
      return;
    }

    if (_online && !_updating) {
      await _startUpdates();
    }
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
        // ✅ NEW — battery indicator in AppBar
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  _batteryIcon(),
                  color: _batteryColor(),
                  size: 20,
                ),
                const SizedBox(width: 4),
                Text(
                  '$_batteryLevel%',
                  style: TextStyle(
                    color: _batteryColor(),
                    fontWeight: FontWeight.bold,
                    fontSize: 13,
                  ),
                ),
              ],
            ),
          ),
        ],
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
                                ? 'Stop Background Sharing'
                                : 'Start Background Sharing'),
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
                                    textAlign: TextAlign.center,
                                    style: Theme.of(context)
                                        .textTheme
                                        .bodyLarge
                                        ?.copyWith(fontWeight: FontWeight.w500))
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
