import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../networking/dio_client.dart';
import '../repositories/account_repository.dart';
import '../networking/request_coordinator.dart';
import '../repositories/admin_repository.dart';
import '../repositories/auth_repository.dart';
import '../repositories/bus_repository.dart';
import '../repositories/community_repository.dart';
import '../repositories/notification_repository.dart';
import '../repositories/route_repository.dart';
import '../repositories/token_storage.dart';
import '../repositories/tracking_repository.dart';
import 'account_controller.dart';
import 'auth_controller.dart';
import 'notifications_controller.dart';
import 'tracking_controller.dart';

final tokenStorageProvider = Provider<TokenStorage>(
  (Ref ref) => TokenStorage(),
);

final requestCoordinatorProvider = Provider<RequestCoordinator>(
  (Ref ref) => RequestCoordinator(),
);

final apiClientProvider = Provider<ApiClient>((Ref ref) {
  return ApiClient(tokenStorage: ref.watch(tokenStorageProvider));
});

final authRepositoryProvider = Provider<AuthRepository>((Ref ref) {
  return AuthRepository(
    client: ref.watch(apiClientProvider),
    storage: ref.watch(tokenStorageProvider),
  );
});

final accountRepositoryProvider = Provider<AccountRepository>((Ref ref) {
  return AccountRepository(
    client: ref.watch(apiClientProvider),
    storage: ref.watch(tokenStorageProvider),
  );
});

final routeRepositoryProvider = Provider<RouteRepository>((Ref ref) {
  return RouteRepository(
    client: ref.watch(apiClientProvider),
    coordinator: ref.watch(requestCoordinatorProvider),
  );
});

final busRepositoryProvider = Provider<BusRepository>((Ref ref) {
  return BusRepository(
    client: ref.watch(apiClientProvider),
    coordinator: ref.watch(requestCoordinatorProvider),
  );
});

final trackingRepositoryProvider = Provider<TrackingRepository>((Ref ref) {
  return TrackingRepository(
    client: ref.watch(apiClientProvider),
    coordinator: ref.watch(requestCoordinatorProvider),
  );
});

final notificationRepositoryProvider = Provider<NotificationRepository>((
  Ref ref,
) {
  return NotificationRepository(client: ref.watch(apiClientProvider));
});

final adminRepositoryProvider = Provider<AdminRepository>((Ref ref) {
  return AdminRepository(client: ref.watch(apiClientProvider));
});

final communityRepositoryProvider = Provider<CommunityRepository>((Ref ref) {
  return CommunityRepository(client: ref.watch(apiClientProvider));
});

final authControllerProvider = ChangeNotifierProvider<AuthController>((
  Ref ref,
) {
  final controller = AuthController(
    repository: ref.watch(authRepositoryProvider),
  );
  ref.onDispose(controller.dispose);
  return controller;
});

final trackingControllerProvider = ChangeNotifierProvider<TrackingController>((
  Ref ref,
) {
  final controller = TrackingController(
    busRepository: ref.watch(busRepositoryProvider),
    routeRepository: ref.watch(routeRepositoryProvider),
    trackingRepository: ref.watch(trackingRepositoryProvider),
  );
  ref.onDispose(controller.dispose);
  return controller;
});

final accountControllerProvider = ChangeNotifierProvider<AccountController>((
  Ref ref,
) {
  final controller = AccountController(
    repository: ref.watch(accountRepositoryProvider),
  );
  ref.onDispose(controller.dispose);
  return controller;
});

final notificationsControllerProvider =
    ChangeNotifierProvider<NotificationsController>((Ref ref) {
      final controller = NotificationsController(
        repository: ref.watch(notificationRepositoryProvider),
      );
      ref.onDispose(controller.dispose);
      return controller;
    });
