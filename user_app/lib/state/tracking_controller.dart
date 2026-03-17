import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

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
      if (_selectedBusId != null) {
        _connectSocket(_selectedBusId!);
      }
    } catch (error) {
      _error = error.toString();
    } finally {
      _loading = false;
      notifyListeners();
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
    _eta = null;
    _selectedAddress = null;
    _closeSocket();
    _cancelFallback();
    if (_selectedBusId != null) {
      _connectSocket(_selectedBusId!);
      await _refreshSelectedBusData();
    }
    notifyListeners();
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
    _locations = <String, BusLocation>{
      for (final location in locations) location.busId: location,
    };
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
    final location = await _trackingRepository.getLocation(
      selected,
      forceRefresh: true,
    );
    if (location != null) {
      _locations = <String, BusLocation>{..._locations, selected: location};
      await _refreshAddressAndEta(location);
    }
    notifyListeners();
  }

  void _connectSocket(String busId) {
    _closeSocket();
    try {
      _channel = _trackingRepository.connectBusLocation(busId);
      _socketSubscription = _channel!.stream.listen(
        (dynamic payload) async {
          final location = _trackingRepository.parseSocketPayload(
            payload,
            busId,
          );
          if (location == null) {
            return;
          }
          _socketConnected = true;
          _fallbackFailures = 0;
          _locations = <String, BusLocation>{..._locations, busId: location};
          await _refreshAddressAndEta(location);
          notifyListeners();
        },
        onError: (_) {
          _socketConnected = false;
          _scheduleFallback();
          notifyListeners();
        },
        onDone: () {
          _socketConnected = false;
          _scheduleFallback();
          notifyListeners();
        },
      );
    } catch (_) {
      _socketConnected = false;
      _scheduleFallback();
    }
  }

  Future<void> _refreshAddressAndEta(BusLocation location) async {
    _selectedAddress = await _trackingRepository.reverseGeocode(
      latitude: location.latitude,
      longitude: location.longitude,
    );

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
      _eta = await _trackingRepository.getEta(
        location: location,
        routeId: routeId,
        speed: selectedBus?.speed,
      );
      _lastEtaRefresh = now;
    } catch (_) {
      _eta = null;
    } finally {
      _etaLoading = false;
      notifyListeners();
    }
  }

  void _scheduleFallback() {
    _cancelFallback();
    final seconds = (3 * (1 << _fallbackFailures)).clamp(3, 15);
    _fallbackTimer = Timer(Duration(seconds: seconds), () async {
      final selected = _selectedBusId;
      if (selected == null) {
        return;
      }
      try {
        final location = await _trackingRepository.getLocation(
          selected,
          forceRefresh: true,
        );
        if (location != null) {
          _locations = <String, BusLocation>{..._locations, selected: location};
          await _refreshAddressAndEta(location);
          _fallbackFailures = 0;
        } else {
          _fallbackFailures += 1;
        }
      } catch (_) {
        _fallbackFailures += 1;
      } finally {
        notifyListeners();
        if (!_socketConnected) {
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
    _socketSubscription?.cancel();
    _socketSubscription = null;
    _channel?.sink.close();
    _channel = null;
    _socketConnected = false;
  }

  @override
  void dispose() {
    _cancelFallback();
    _closeSocket();
    super.dispose();
  }
}

extension _FirstOrNullExtension<T> on Iterable<T> {
  T? get firstOrNull => isEmpty ? null : first;
}
