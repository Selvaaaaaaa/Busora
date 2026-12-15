import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../state/app_providers.dart';
import '../../../utils/json_utils.dart';
import '../../widgets/section_card.dart';

class AccountScreen extends ConsumerStatefulWidget {
  const AccountScreen({super.key});

  @override
  ConsumerState<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends ConsumerState<AccountScreen> {
  final _profileKey = GlobalKey<FormState>();
  final _firstNameController = TextEditingController();
  final _lastNameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _addressController = TextEditingController();
  final _cityController = TextEditingController();
  final _stateController = TextEditingController();
  final _zipController = TextEditingController();
  final _dobController = TextEditingController();
  final _currentPasswordController = TextEditingController();
  final _newPasswordController = TextEditingController();
  final _deletePasswordController = TextEditingController();
  final _deleteEmailOtpController = TextEditingController();
  final _emailChangeCodeController = TextEditingController();

  bool _profileInitialized = false;
  bool _notificationsEnabled = true;
  bool _emailAlertsEnabled = true;
  bool _twoFactorEnabled = false;
  String _language = 'en';
  String _gender = '';

  @override
  void initState() {
    super.initState();
    Future<void>.microtask(_load);
  }

  @override
  void dispose() {
    _firstNameController.dispose();
    _lastNameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _addressController.dispose();
    _cityController.dispose();
    _stateController.dispose();
    _zipController.dispose();
    _dobController.dispose();
    _currentPasswordController.dispose();
    _newPasswordController.dispose();
    _deletePasswordController.dispose();
    _deleteEmailOtpController.dispose();
    _emailChangeCodeController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final auth = ref.read(authControllerProvider);
    final user = auth.user;
    if (user == null) {
      return;
    }
    if (!_profileInitialized) {
      _firstNameController.text = user.firstName;
      _lastNameController.text = user.lastName;
      _emailController.text = user.email;
      _phoneController.text = user.phone ?? '';
      _twoFactorEnabled = user.twoFactorEnabled;
      _profileInitialized = true;
    }

    await ref.read(accountControllerProvider).loadSettings(user.id);
    if (!mounted) {
      return;
    }

    final settings = ref.read(accountControllerProvider).settings;
    setState(() {
      final nestedNotifications = asMap(settings['notifications']);
      _notificationsEnabled =
          asBool(settings['notificationsEnabled']) ??
          asBool(nestedNotifications['inApp']) ??
          true;
      _emailAlertsEnabled =
          asBool(settings['emailAlertsEnabled']) ??
          asBool(nestedNotifications['email']) ??
          true;
      _language = (settings['language'] as String?)?.toLowerCase() == 'ta'
          ? 'ta'
          : 'en';
      final details = asMap(settings['details']);
      _addressController.text = (details['address'] ?? '').toString();
      _cityController.text = (details['city'] ?? '').toString();
      _stateController.text = (details['state'] ?? '').toString();
      _zipController.text = (details['zip'] ?? '').toString();
      _dobController.text = (details['dob'] ?? '').toString();
      _gender = (details['gender'] ?? '').toString();
    });
  }

  Future<void> _saveProfile() async {
    if (!_profileKey.currentState!.validate()) {
      return;
    }
    final auth = ref.read(authControllerProvider);
    final user = auth.user;
    if (user == null) {
      return;
    }

    final changingEmail = _emailController.text.trim() != user.email;
    final updatedUser = await ref
        .read(accountControllerProvider)
        .saveProfile(
          userId: user.id,
          firstName: _firstNameController.text.trim(),
          lastName: _lastNameController.text.trim(),
          email: _emailController.text.trim(),
          emailOtp: changingEmail
              ? _emailChangeCodeController.text.trim()
              : null,
          language: _language,
        );

    if (!mounted) return;
    if (updatedUser != null && changingEmail) {
      await auth.logout();
      return;
    }
    if (updatedUser != null) {
      ref.read(authControllerProvider).setUser(updatedUser);
      setState(() {
        _twoFactorEnabled = updatedUser.twoFactorEnabled;
        _phoneController.text = updatedUser.phone ?? _phoneController.text;
      });
    }
  }

  Future<void> _saveSettings() async {
    final user = ref.read(authControllerProvider).user;
    if (user == null) {
      return;
    }

    await ref
        .read(accountControllerProvider)
        .saveSettings(
          userId: user.id,
          settings: <String, dynamic>{
            'notificationsEnabled': _notificationsEnabled,
            'emailAlertsEnabled': _emailAlertsEnabled,
            'language': _language,
            'details': <String, dynamic>{
              'address': _addressController.text.trim(),
              'city': _cityController.text.trim(),
              'state': _stateController.text.trim(),
              'zip': _zipController.text.trim(),
              'dob': _dobController.text.trim(),
              'gender': _gender,
            },
          },
        );
  }

  Future<void> _toggle2FA(bool enabled) async {
    final user = ref.read(authControllerProvider).user;
    if (user == null) {
      return;
    }
    final applied = await ref
        .read(accountControllerProvider)
        .toggle2FA(userId: user.id, enabled: enabled);
    if (!mounted || ref.read(accountControllerProvider).error != null) return;
    if (applied) {
      await ref.read(authControllerProvider).logout();
      return;
    }
    setState(() {
      _twoFactorEnabled = applied;
    });
  }

  Future<void> _updatePhoneAndDetails() async {
    final user = ref.read(authControllerProvider).user;
    if (user == null) {
      return;
    }
    await ref
        .read(accountControllerProvider)
        .updatePhone(userId: user.id, phone: _phoneController.text.trim());
    await ref
        .read(accountControllerProvider)
        .updateDetails(
          userId: user.id,
          details: <String, dynamic>{
            'address': _addressController.text.trim(),
            'city': _cityController.text.trim(),
            'state': _stateController.text.trim(),
            'zip': _zipController.text.trim(),
            'dob': _dobController.text.trim(),
            'gender': _gender,
          },
        );
  }

  Future<void> _updateNotificationPreferences() async {
    final user = ref.read(authControllerProvider).user;
    if (user == null) {
      return;
    }
    await ref
        .read(accountControllerProvider)
        .updateNotificationPreferences(
          userId: user.id,
          preferences: <String, dynamic>{
            'inApp': _notificationsEnabled,
            'email': _emailAlertsEnabled,
          },
        );
  }

  Future<void> _resetPassword() async {
    final user = ref.read(authControllerProvider).user;
    if (user == null) {
      return;
    }
    await ref
        .read(accountControllerProvider)
        .resetPassword(
          userId: user.id,
          currentPassword: _currentPasswordController.text,
          newPassword: _newPasswordController.text,
        );
    if (ref.read(accountControllerProvider).error == null) {
      _currentPasswordController.clear();
      _newPasswordController.clear();
      await ref.read(authControllerProvider).logout();
    }
  }

  Future<void> _deleteWithPassword() async {
    final user = ref.read(authControllerProvider).user;
    if (user == null) {
      return;
    }
    await ref
        .read(accountControllerProvider)
        .deleteAccountWithPassword(
          userId: user.id,
          currentPassword: _deletePasswordController.text,
        );
    if (!mounted) {
      return;
    }
    if (ref.read(accountControllerProvider).error == null) {
      await ref.read(authControllerProvider).logout();
      if (mounted) {
        context.go('/login');
      }
    }
  }

  Future<void> _deleteWithOtp() async {
    final user = ref.read(authControllerProvider).user;
    if (user == null) {
      return;
    }
    await ref
        .read(accountControllerProvider)
        .deleteAccount(
          userId: user.id,
          emailOtp: _deleteEmailOtpController.text.trim(),
          currentPassword: _deletePasswordController.text,
        );
    if (!mounted) {
      return;
    }
    if (ref.read(accountControllerProvider).error == null) {
      await ref.read(authControllerProvider).logout();
      if (mounted) {
        context.go('/login');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final account = ref.watch(accountControllerProvider);

    return ListView(
      children: <Widget>[
        SectionCard(
          child: Form(
            key: _profileKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(
                  'Account profile',
                  style: Theme.of(
                    context,
                  ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _firstNameController,
                  decoration: const InputDecoration(labelText: 'First name'),
                  validator: (value) => (value == null || value.trim().isEmpty)
                      ? 'First name is required'
                      : null,
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _lastNameController,
                  decoration: const InputDecoration(labelText: 'Last name'),
                  validator: (value) => (value == null || value.trim().isEmpty)
                      ? 'Last name is required'
                      : null,
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _emailController,
                  onChanged: (_) =>
                      setState(() => _emailChangeCodeController.clear()),
                  decoration: const InputDecoration(labelText: 'Email'),
                  validator: (value) => (value == null || value.trim().isEmpty)
                      ? 'Email is required'
                      : null,
                ),
                const SizedBox(height: 12),
                if (_emailController.text.trim() !=
                    ref.read(authControllerProvider).user?.email) ...[
                  OutlinedButton(
                    onPressed: account.performingAction
                        ? null
                        : () {
                            final user = ref.read(authControllerProvider).user;
                            if (user != null) {
                              ref
                                  .read(accountControllerProvider)
                                  .sendEmailChangeCode(
                                    user.id,
                                    _emailController.text.trim(),
                                  );
                            }
                          },
                    child: const Text('Verify new email'),
                  ),
                  TextFormField(
                    controller: _emailChangeCodeController,
                    decoration: const InputDecoration(
                      labelText: 'New email code',
                    ),
                    validator: (value) => value?.trim().length == 6
                        ? null
                        : 'Enter the six-digit code',
                  ),
                ],
                DropdownButtonFormField<String>(
                  initialValue: _language,
                  decoration: const InputDecoration(labelText: 'Language'),
                  items: const <DropdownMenuItem<String>>[
                    DropdownMenuItem(value: 'en', child: Text('English')),
                    DropdownMenuItem(value: 'ta', child: Text('Tamil')),
                  ],
                  onChanged: (value) {
                    if (value == null) {
                      return;
                    }
                    setState(() {
                      _language = value;
                    });
                  },
                ),
                const SizedBox(height: 16),
                Align(
                  alignment: Alignment.centerRight,
                  child: FilledButton.icon(
                    onPressed: account.savingProfile ? null : _saveProfile,
                    icon: const Icon(Icons.save_rounded),
                    label: Text(
                      account.savingProfile ? 'Saving...' : 'Save profile',
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        SectionCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Text(
                'Contact and details',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              TextFormField(
                controller: _phoneController,
                decoration: const InputDecoration(labelText: 'Phone'),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _addressController,
                decoration: const InputDecoration(labelText: 'Address'),
              ),
              const SizedBox(height: 12),
              Row(
                children: <Widget>[
                  Expanded(
                    child: TextFormField(
                      controller: _cityController,
                      decoration: const InputDecoration(labelText: 'City'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: TextFormField(
                      controller: _stateController,
                      decoration: const InputDecoration(labelText: 'State'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: <Widget>[
                  Expanded(
                    child: TextFormField(
                      controller: _zipController,
                      decoration: const InputDecoration(labelText: 'ZIP code'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: TextFormField(
                      controller: _dobController,
                      decoration: const InputDecoration(
                        labelText: 'DOB (YYYY-MM-DD)',
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: _gender.isEmpty ? null : _gender,
                decoration: const InputDecoration(labelText: 'Gender'),
                items: const <DropdownMenuItem<String>>[
                  DropdownMenuItem(value: 'male', child: Text('Male')),
                  DropdownMenuItem(value: 'female', child: Text('Female')),
                  DropdownMenuItem(value: 'other', child: Text('Other')),
                ],
                onChanged: (value) {
                  setState(() {
                    _gender = value ?? '';
                  });
                },
              ),
              const SizedBox(height: 12),
              Align(
                alignment: Alignment.centerRight,
                child: OutlinedButton.icon(
                  onPressed: account.performingAction
                      ? null
                      : _updatePhoneAndDetails,
                  icon: const Icon(Icons.contact_phone_rounded),
                  label: const Text('Update contact details'),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SectionCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Text(
                'Security',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Two-factor authentication'),
                value: _twoFactorEnabled,
                onChanged: account.performingAction ? null : _toggle2FA,
              ),
              const SizedBox(height: 8),
              TextFormField(
                controller: _currentPasswordController,
                decoration: const InputDecoration(
                  labelText: 'Current password',
                ),
                obscureText: true,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _newPasswordController,
                decoration: const InputDecoration(labelText: 'New password'),
                obscureText: true,
              ),
              const SizedBox(height: 12),
              Align(
                alignment: Alignment.centerRight,
                child: OutlinedButton.icon(
                  onPressed: account.performingAction ? null : _resetPassword,
                  icon: const Icon(Icons.password_rounded),
                  label: const Text('Reset password'),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SectionCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Text(
                'Notification settings',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Enable in-app notifications'),
                value: _notificationsEnabled,
                onChanged: (value) {
                  setState(() {
                    _notificationsEnabled = value;
                  });
                },
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Enable email alerts'),
                value: _emailAlertsEnabled,
                onChanged: (value) {
                  setState(() {
                    _emailAlertsEnabled = value;
                  });
                },
              ),
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerRight,
                child: OutlinedButton.icon(
                  onPressed: account.savingSettings ? null : _saveSettings,
                  icon: const Icon(Icons.tune_rounded),
                  label: Text(
                    account.savingSettings ? 'Saving...' : 'Save settings',
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerRight,
                child: OutlinedButton.icon(
                  onPressed: account.performingAction
                      ? null
                      : _updateNotificationPreferences,
                  icon: const Icon(Icons.notifications_active_rounded),
                  label: const Text('Apply preferences'),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SectionCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Text(
                'Activity log',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              if (account.activityLog.isEmpty)
                const Text('No recent account activity.')
              else
                for (final entry in account.activityLog.take(8))
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.history_rounded),
                    title: Text((entry['type'] ?? 'activity').toString()),
                    subtitle: Text((entry['timestamp'] ?? '').toString()),
                  ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SectionCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Text(
                'Danger zone',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              Row(
                children: <Widget>[
                  Expanded(
                    child: TextFormField(
                      controller: _deletePasswordController,
                      decoration: const InputDecoration(
                        labelText: 'Current password',
                      ),
                      obscureText: true,
                    ),
                  ),
                  const SizedBox(width: 12),
                  FilledButton.tonal(
                    onPressed: account.performingAction
                        ? null
                        : _deleteWithPassword,
                    child: const Text('Delete with password'),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Align(
                alignment: Alignment.centerLeft,
                child: OutlinedButton(
                  onPressed: account.performingAction
                      ? null
                      : () {
                          final user = ref.read(authControllerProvider).user;
                          if (user != null) {
                            ref
                                .read(accountControllerProvider)
                                .sendDeleteAccountOtp(user.id);
                          }
                        },
                  child: const Text('Send delete-account OTP'),
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _deleteEmailOtpController,
                decoration: const InputDecoration(labelText: 'Email OTP'),
              ),
              const SizedBox(height: 12),
              const Text(
                'Enter your current password above and the email code to confirm.',
              ),
              Align(
                alignment: Alignment.centerRight,
                child: FilledButton(
                  onPressed: account.performingAction ? null : _deleteWithOtp,
                  child: const Text('Delete with password and code'),
                ),
              ),
            ],
          ),
        ),
        if (account.loading)
          const Padding(
            padding: EdgeInsets.only(top: 16),
            child: Center(child: CircularProgressIndicator()),
          ),
        if (account.error != null)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Text(
              account.error!,
              style: TextStyle(color: Theme.of(context).colorScheme.error),
            ),
          ),
        if (account.successMessage != null)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Text(
              account.successMessage!,
              style: TextStyle(
                color: Theme.of(context).colorScheme.primary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
      ],
    );
  }
}
