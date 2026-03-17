import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../state/app_providers.dart';
import '../../widgets/section_card.dart';

class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() =>
      _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  @override
  void initState() {
    super.initState();
    Future<void>.microtask(_load);
  }

  Future<void> _load() async {
    final user = ref.read(authControllerProvider).user;
    if (user == null) {
      return;
    }
    await ref
        .read(notificationsControllerProvider)
        .load(userType: user.role, userId: user.id);
  }

  Future<void> _deleteNotification(String notificationId) async {
    final user = ref.read(authControllerProvider).user;
    if (user == null) {
      return;
    }
    await ref
        .read(notificationsControllerProvider)
        .delete(
          userType: user.role,
          userId: user.id,
          notificationId: notificationId,
        );
  }

  @override
  Widget build(BuildContext context) {
    final controller = ref.watch(notificationsControllerProvider);
    final user = ref.watch(authControllerProvider).user;

    return SectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              Text(
                'Notifications',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
              ),
              const Spacer(),
              TextButton(onPressed: _load, child: const Text('Refresh')),
              TextButton(
                onPressed: user == null
                    ? null
                    : () => ref
                          .read(notificationsControllerProvider)
                          .markAllRead(userType: user.role, userId: user.id),
                child: const Text('Mark all read'),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (controller.loading)
            const Center(child: CircularProgressIndicator())
          else if (controller.error != null)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 24),
              child: Text(
                controller.error!,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            )
          else if (controller.notifications.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 24),
              child: Text('No notifications yet.'),
            )
          else
            for (final notification in controller.notifications)
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: Icon(
                  notification.isRead
                      ? Icons.mark_email_read_rounded
                      : Icons.mark_email_unread_rounded,
                ),
                title: Text(notification.title),
                subtitle: Text(notification.message),
                trailing: Text(notification.createdAt ?? ''),
                onTap: user == null
                    ? null
                    : () => ref
                          .read(notificationsControllerProvider)
                          .markRead(
                            userType: user.role,
                            userId: user.id,
                            notificationId: notification.id,
                          ),
                onLongPress: user == null
                    ? null
                    : () => _deleteNotification(notification.id),
              ),
        ],
      ),
    );
  }
}
