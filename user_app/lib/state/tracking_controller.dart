import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

import '../config/app_config.dart';
import '../models/bus.dart';
import '../models/bus_location.dart';
import '../models/route_model.dart';
import '../repositories/bus_repository.dart';
import '../repositories/route_repository.dart';
import '../repositories/tracking_repository.dart';

class TrackingController extends ChangeNotifier {
  TrackingController({
    required BusRepository busRepository,
    required RouteRepository routeRepository,
    required TrackingRepository trackingRepository,
  }) : _busRepository = busRepository,
       _routeRepository = routeRepository,
       _trackingRepository = trackingRepository;

  final BusRepository _busRepository;
  final RouteRepository _routeRepository;
  final TrackingRepository _trackingRepository;

  bool _loading = false;
  bool _socketConnected = false;
  String? _error;
  List<Bus> _buses = const <Bus>[];
  List<TransitRoute> _routes = const <TransitRoute>[];
  Map<String, BusLocation> _locations = <String, BusLocation>{};
  String _statusFilter = 'all';
  String? _routeFilter;
  String? _selectedBusId;
  String? _selectedAddress;
  EtaResult? _eta;
  DateTime? _lastEtaRefresh;
  Timer? _fallbackTimer;
  Timer? _reconnectTimer;
  Timer? _silenceTimer;
  int _generation = 0;
  int _reconnectAttempts = 0;
  bool _disposed = false;
  StreamSubscription<dynamic>? _socketSubscription;
  WebSocketChannel? _channel;
  int _fallbackFailures = 0;
  bool _etaLoading = false;

  bool get loading => _loading;
  bool get socketConnected => _socketConnected;
  String? get error => _error;
  List<Bus> get allBuses => List<Bus>.unmodifiable(_buses);
  List<Bus> get buses => _applyFilters(_buses);
  List<TransitRoute> get routes => _routes;
  Map<String, BusLocation> get locations => _locations;
  String get statusFilter => _statusFilter;
  String? get routeFilter => _routeFilter;
  String? get selectedBusId => _selectedBusId;
  BusLocation? get selectedLocation =>
      _selectedBusId == null ? null : _locations[_selectedBusId!];
  String? get selectedAddress => _selectedAddress;
  EtaResult? get eta => _eta;
  bool get etaLoading => _etaLoading;
  int get activeBusesCount =>
      _buses.where((Bus bus) => derivedBusStatus(bus) == 'active').length;
  int get inactiveBusesCount => _buses.length - activeBusesCount;

  Future<void> initialize({bool forceRefresh = false}) async {
    _loading = true;
    _error = null;
    notifyListeners();

    try {
      final buses = await _busRepository.listBuses(
        forceRefresh: forceRefresh,
        limit: 50,
      );
      final routes = await _routeRepository.listRoutes(
        forceRefresh: forceRefresh,
        limit: 50,
      );
      _buses = buses;
      _routes = routes;
      await _refreshLocations(forceRefresh: forceRefresh);
      if (_disposed) return;
      if (_selectedBusId != null &&
          _channel == null &&
          _reconnectTimer == null) {
        _connectSocket(_selectedBusId!);
      }
    } catch (error) {
      _error = error.toString();
    } finally {
      _loading = false;
      if (!_disposed) notifyListeners();
    }
  }

  Future<void> refresh() => initialize(forceRefresh: true);

  void updateStatusFilter(String status) {
    _statusFilter = status;
    notifyListeners();
  }

  void updateRouteFilter(String? routeId) {
    _routeFilter = routeId == 'all' ? null : routeId;
    notifyListeners();
  }

  Future<void> selectBus(String? busId) async {
    if (busId == null || busId.isEmpty) {
      _selectedBusId = null;
    } else {
      final exists = _buses.any((Bus bus) => bus.id == busId);
      _selectedBusId = exists ? busId : null;
    }
    _generation++;
    _fallbackFailures = 0;
    _lastEtaRefresh = null;
    _etaLoading = false;
    _reconnectAttempts = 0;
    _eta = null;
    _selectedAddress = null;
    _closeSocket();
    _cancelFallback();
    if (_selectedBusId != null) {
      _connectSocket(_selectedBusId!);
      await _refreshSelectedBusData();
    }
    if (!_disposed) notifyListeners();
  }

  String derivedBusStatus(Bus bus) {
    final location = _locations[bus.id];
    if (location != null) {
      return location.isFresh ? 'active' : 'inactive';
    }
    return bus.status.toLowerCase();
  }

  Future<void> _refreshLocations({bool forceRefresh = false}) async {
    final locations = await _trackingRepository.listLocations(
      forceRefresh: forceRefresh,
      limit: 50,
      busIds: _buses.map((Bus bus) => bus.id).toList(growable: false),
    );
    // A fleet request may finish after a more recent live update.
    final latest = <String, BusLocation>{
      for (final location in locations) location.busId: location,
    };
    final live = selectedLocation;
    if (live != null &&
        (live.timestampMs ?? 0) > (latest[live.busId]?.timestampMs ?? 0)) {
      latest[live.busId] = live;
    }
    _locations = latest;
  }

  List<Bus> _applyFilters(List<Bus> buses) {
    return buses
        .where((Bus bus) {
          final location = _locations[bus.id];
          final derivedStatus = location == null
              ? bus.status
              : (location.isFresh ? 'active' : 'inactive');
          final matchesStatus =
              _statusFilter == 'all' || derivedStatus == _statusFilter;
          final matchesRoute =
              _routeFilter == null || bus.routeIds.contains(_routeFilter);
          return matchesStatus && matchesRoute;
        })
        .toList(growable: false);
  }

  Future<void> _refreshSelectedBusData() async {
    final selected = _selectedBusId;
    if (selected == null) {
      return;
    }
    final generation = _generation;
    try {
      final location = await _trackingRepository.getLocation(
        selected,
        forceRefresh: true,
      );
      if (location != null && generation == _generation) {
        await _applyLocation(location);
      }
    } catch (_) {
      if (generation == _generation && !_socketConnected) _scheduleFallback();
    }
  }

  Future<void> _applyLocation(BusLocation location) async {
    if (_disposed || _selectedBusId != location.busId) return;
    final previous = _locations[location.busId];
    if ((previous?.timestampMs ?? 0) > (location.timestampMs ?? 0)) return;
    _locations = {..._locations, location.busId: location};
    notifyListeners();
    await _refreshAddressAndEta(location);
  }

  void _connectSocket(String busId) {
    _closeSocket();
    final generation = _generation;
    void disconnected() {
      if (_disposed || generation != _generation || _reconnectTimer != null) {
        return;
      }
      _silenceTimer?.cancel();
      _socketConnected = false;
      _scheduleFallback();
      final seconds = (1 << _reconnectAttempts.clamp(0, 4)).clamp(1, 15);
      _reconnectAttempts++;
      _reconnectTimer = Timer(Duration(seconds: seconds), () {
        if (generation == _generation) _connectSocket(busId);
      });
      notifyListeners();
    }

    // Some lost connections never emit an error or close event.
    void watchForSilence() {
      _silenceTimer?.cancel();
      _silenceTimer = Timer(
        Duration(milliseconds: AppConfig.busActiveThresholdMs),
        disconnected,
      );
    }

    try {
      final channel = _trackingRepository.connectBusLocation(busId);
      _channel = channel;
      watchForSilence();
      _socketSubscription = channel.stream.listen(
        (dynamic payload) {
          if (generation != _generation || _channel != channel) return;
          final location = _trackingRepository.parseSocketPayload(
            payload,
            busId,
          );
          if (location == null || location.busId != busId) return;
          _reconnectTimer?.cancel();
          _reconnectTimer = null;
          watchForSilence();
          _socketConnected = true;
          _reconnectAttempts = 0;
          _fallbackFailures = 0;
          _cancelFallback();
          unawaited(_applyLocation(location));
        },
        onError: (_) => disconnected(),
        onDone: disconnected,
        cancelOnError: true,
      );
    } catch (_) {
      disconnected();
    }
  }

  Future<void> _refreshAddressAndEta(BusLocation location) async {
    final generation = _generation;
    final address = await _trackingRepository.reverseGeocode(
      latitude: location.latitude,
      longitude: location.longitude,
    );

    if (generation != _generation || _locations[location.busId] != location) {
      return;
    }
    _selectedAddress = address;
    notifyListeners();
    final selectedBus = _buses
        .where((Bus bus) => bus.id == location.busId)
        .cast<Bus?>()
        .firstOrNull;
    final routeId = selectedBus?.routeIds.isNotEmpty == true
        ? selectedBus!.routeIds.first
        : null;
    final now = DateTime.now();
    if (routeId == null || _etaLoading) {
      return;
    }
    if (_lastEtaRefresh != null &&
        now.difference(_lastEtaRefresh!) < const Duration(seconds: 15)) {
      return;
    }

    _etaLoading = true;
    notifyListeners();
    try {
      final eta = await _trackingRepository.getEta(
        location: location,
        routeId: routeId,
        speed: selectedBus?.speed,
      );
      if (generation != _generation) return;
      _eta = eta;
      _lastEtaRefresh = now;
    } catch (_) {
      if (generation == _generation) _eta = null;
    } finally {
      if (generation == _generation) {
        _etaLoading = false;
        notifyListeners();
      }
    }
  }

  void _scheduleFallback() {
    if (_disposed || _fallbackTimer != null) return;
    final generation = _generation;
    final seconds = (3 * (1 << _fallbackFailures.clamp(0, 3))).clamp(3, 15);
    _fallbackTimer = Timer(Duration(seconds: seconds), () async {
      _fallbackTimer = null;
      final selected = _selectedBusId;
      if (selected == null) {
        return;
      }
      try {
        final location = await _trackingRepository.getLocation(
          selected,
          forceRefresh: true,
        );
        if (generation != _generation || _socketConnected) return;
        if (location != null) {
          _fallbackFailures = 0;
          await _applyLocation(location);
        } else {
          _fallbackFailures += 1;
        }
      } catch (_) {
        if (generation == _generation && !_socketConnected) {
          _fallbackFailures += 1;
        }
      } finally {
        if (generation == _generation && !_socketConnected) {
          _scheduleFallback();
        }
      }
    });
  }

  void _cancelFallback() {
    _fallbackTimer?.cancel();
    _fallbackTimer = null;
  }

  void _closeSocket() {
    _silenceTimer?.cancel();
    _silenceTimer = null;
    _reconnectTimer?.cancel();
    _reconnectTimer = null;
    _socketSubscription?.cancel();
    _socketSubscription = null;
    _channel?.sink.close();
    _channel = null;
    _socketConnected = false;
  }

  @override
  void dispose() {
    _disposed = true;
    _generation++;
    _cancelFallback();
    _closeSocket();
    super.dispose();
  }
}

extension _FirstOrNullExtension<T> on Iterable<T> {
  T? get firstOrNull => isEmpty ? null : first;
}
