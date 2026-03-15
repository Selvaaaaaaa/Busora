import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/app_settings_service.dart';
import '../services/driver_background_service.dart';
import '../services/notification_service.dart';
import '../services/localization_service.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  @override
  Widget build(BuildContext context) {
    final notificationService = Provider.of<NotificationService>(context);
    final localizationService = Provider.of<LocalizationService>(context);
    final appSettings = Provider.of<AppSettingsService>(context);

    double textScale = appSettings.textScale;
    Locale currentLocale = localizationService.currentLocale;
    bool notificationsEnabled = notificationService.enabled;
    int locationInterval = appSettings.locationIntervalSeconds;
    final colorScheme = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title:
            Text('Settings', style: Theme.of(context).textTheme.headlineMedium),
        centerTitle: true,
        elevation: 0,
      ),
      body: Center(
        child: SingleChildScrollView(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Card(
              elevation: 3,
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(28)),
              child: Padding(
                padding:
                    const EdgeInsets.symmetric(vertical: 32, horizontal: 24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Icon(Icons.settings,
                            size: 48,
                            color: colorScheme.primary,
                            semanticLabel: 'Settings Icon'),
                        const SizedBox(width: 16),
                        Text('Settings',
                            style: Theme.of(context).textTheme.titleLarge),
                      ],
                    ),
                    const SizedBox(height: 28),
                    SwitchListTile(
                      title: const Text('Enable Notifications'),
                      subtitle: const Text(
                          'Persist notification preference on this device.'),
                      value: notificationsEnabled,
                      onChanged: (val) async {
                        if (val) {
                          final granted = await DriverBackgroundService
                              .requestNotificationPermission();
                          if (!granted) {
                            if (!mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text(
                                    'Notification permission is still disabled in system settings.'),
                              ),
                            );
                            return;
                          }
                        }
                        await notificationService.setEnabled(val);
                        if (!mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(
                              val
                                  ? 'Notifications enabled'
                                  : 'Notifications disabled',
                            ),
                          ),
                        );
                      },
                      secondary:
                          const Icon(Icons.notifications_active_outlined),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16)),
                      tileColor: colorScheme.surfaceContainerHighest,
                    ),
                    const SizedBox(height: 12),
                    ListTile(
                      leading: const Icon(Icons.sync_alt_rounded),
                      title: const Text('Location Update Interval'),
                      subtitle:
                          Text('Current: every $locationInterval seconds'),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16)),
                      tileColor: colorScheme.surfaceContainerHighest,
                      onTap: () {
                        showModalBottomSheet<void>(
                          context: context,
                          shape: const RoundedRectangleBorder(
                            borderRadius:
                                BorderRadius.vertical(top: Radius.circular(24)),
                          ),
                          builder: (context) => SafeArea(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const SizedBox(height: 12),
                                Text('Choose update interval',
                                    style: Theme.of(context)
                                        .textTheme
                                        .titleMedium),
                                const SizedBox(height: 8),
                                ...[3, 5, 10].map(
                                  (seconds) => ListTile(
                                    leading: Icon(
                                      seconds == locationInterval
                                          ? Icons.radio_button_checked
                                          : Icons.radio_button_off,
                                    ),
                                    title: Text('Every $seconds seconds'),
                                    onTap: () async {
                                      await appSettings
                                          .setLocationIntervalSeconds(seconds);
                                      if (!context.mounted) return;
                                      Navigator.pop(context);
                                      ScaffoldMessenger.of(context)
                                          .showSnackBar(
                                        SnackBar(
                                          content: Text(
                                              'Location interval set to every $seconds seconds'),
                                        ),
                                      );
                                    },
                                  ),
                                ),
                                const SizedBox(height: 12),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 12),
                    ListTile(
                      leading: const Icon(Icons.text_fields_rounded),
                      title: const Text('Text Size'),
                      subtitle:
                          Text('Current: ${textScale.toStringAsFixed(1)}x'),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16)),
                      tileColor: colorScheme.surfaceContainerHighest,
                      onTap: () {
                        showDialog(
                          context: context,
                          builder: (ctx) => AlertDialog(
                            title: const Text('Adjust Text Size'),
                            content: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                ListTile(
                                  title: const Text('Small'),
                                  onTap: () async {
                                    await appSettings.setTextScale(0.9);
                                    if (!context.mounted) return;
                                    Navigator.pop(ctx);
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                          content:
                                              Text('Text size set to Small')),
                                    );
                                  },
                                ),
                                ListTile(
                                  title: const Text('Normal'),
                                  onTap: () async {
                                    await appSettings.setTextScale(1.0);
                                    if (!context.mounted) return;
                                    Navigator.pop(ctx);
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                          content:
                                              Text('Text size set to Normal')),
                                    );
                                  },
                                ),
                                ListTile(
                                  title: const Text('Large'),
                                  onTap: () async {
                                    await appSettings.setTextScale(1.15);
                                    if (!context.mounted) return;
                                    Navigator.pop(ctx);
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                          content:
                                              Text('Text size set to Large')),
                                    );
                                  },
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 12),
                    ListTile(
                      leading: const Icon(Icons.language_rounded),
                      title: const Text('Language'),
                      subtitle: Text(currentLocale.languageCode == 'en'
                          ? 'English'
                          : 'Tamil'),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16)),
                      tileColor: colorScheme.surfaceContainerHighest,
                      onTap: () {
                        showDialog(
                          context: context,
                          builder: (context) => AlertDialog(
                            title: const Text('Select Language'),
                            content: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                ListTile(
                                  title: const Text('English'),
                                  onTap: () async {
                                    await localizationService
                                        .setLocale(const Locale('en'));
                                    if (!context.mounted) return;
                                    Navigator.pop(context);
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                          content:
                                              Text('Language set to English')),
                                    );
                                  },
                                ),
                                ListTile(
                                  title: const Text('Tamil'),
                                  onTap: () async {
                                    await localizationService
                                        .setLocale(const Locale('ta'));
                                    if (!context.mounted) return;
                                    Navigator.pop(context);
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                          content:
                                              Text('Language set to Tamil')),
                                    );
                                  },
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 20),
                    Text(
                      'Offline Mode was removed because it was not wired to app behavior. The remaining settings now persist and apply immediately.',
                      style: Theme.of(context).textTheme.bodySmall,
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
