import 'package:flutter/material.dart';
import '../services/driver_service.dart';
import '../services/session_service.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  Map<String, dynamic>? _profile;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _fetchProfile();
  }

  Future<void> _fetchProfile() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final userId = await SessionService.getUserId();
      if (userId == null || userId.isEmpty) {
        setState(() {
          _error = 'User ID not found.';
        });
        return;
      }
      final res = await DriverService.getProfile(userId);
      setState(() {
        _profile = res;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
      });
    } finally {
      setState(() {
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('Driver Profile',
            style: Theme.of(context).textTheme.headlineMedium),
        centerTitle: true,
        elevation: 0,
      ),
      body: AnimatedSwitcher(
        duration: const Duration(milliseconds: 300),
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null
                ? Center(
                    child: Text(_error!,
                        style: TextStyle(
                            color: Theme.of(context).colorScheme.error,
                            fontWeight: FontWeight.w600)))
                : _profile == null
                    ? const Center(child: Text('No profile data'))
                    : Center(
                        child: SingleChildScrollView(
                          child: Padding(
                            padding: const EdgeInsets.all(24.0),
                            child: Card(
                              elevation: 3,
                              shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(28)),
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                    vertical: 32, horizontal: 24),
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    Center(
                                      child: CircleAvatar(
                                        radius: 44,
                                        backgroundImage:
                                            _profile!['photoUrl'] != null &&
                                                    _profile!['photoUrl'] != ''
                                                ? NetworkImage(
                                                    _profile!['photoUrl'])
                                                : null,
                                        child: _profile!['photoUrl'] == null ||
                                                _profile!['photoUrl'] == ''
                                            ? Icon(Icons.person,
                                                size: 56,
                                                color: Theme.of(context)
                                                    .colorScheme
                                                    .primary)
                                            : null,
                                      ),
                                    ),
                                    const SizedBox(height: 18),
                                    Text(
                                      '${_profile!['firstName'] ?? ''}${_profile!['lastName'] != null ? ' ${_profile!['lastName']}' : ''}',
                                      style: Theme.of(context)
                                          .textTheme
                                          .headlineMedium,
                                      textAlign: TextAlign.center,
                                    ),
                                    const SizedBox(height: 24),
                                    _ProfileInfoTile(
                                      icon: Icons.person_outline,
                                      label: 'Name',
                                      value: '${_profile!['firstName'] ?? ''}${_profile!['lastName'] != null ? ' ${_profile!['lastName']}' : ''}'
                                              .trim()
                                              .isEmpty
                                          ? 'N/A'
                                          : '${_profile!['firstName'] ?? ''}${_profile!['lastName'] != null ? ' ${_profile!['lastName']}' : ''}',
                                    ),
                                    const SizedBox(height: 12),
                                    _ProfileInfoTile(
                                      icon: Icons.email_outlined,
                                      label: 'Email',
                                      value: (_profile!['email'] ?? '')
                                              .toString()
                                              .isEmpty
                                          ? 'N/A'
                                          : _profile!['email'].toString(),
                                    ),
                                    const SizedBox(height: 12),
                                    _ProfileInfoTile(
                                      icon: Icons.phone_outlined,
                                      label: 'Mobile Number',
                                      value: (_profile!['phone'] ?? '')
                                              .toString()
                                              .isEmpty
                                          ? 'N/A'
                                          : _profile!['phone'].toString(),
                                    ),
                                    const SizedBox(height: 20),
                                    OutlinedButton.icon(
                                      onPressed: _fetchProfile,
                                      icon: const Icon(Icons.refresh),
                                      label: const Text('Refresh Profile'),
                                    ),
                                  ],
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

class _ProfileInfoTile extends StatelessWidget {
  const _ProfileInfoTile({
    required this.icon,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(18),
      ),
      child: Row(
        children: [
          Icon(icon, color: colorScheme.primary),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: Theme.of(context).textTheme.labelLarge),
                const SizedBox(height: 4),
                Text(value, style: Theme.of(context).textTheme.bodyLarge),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
