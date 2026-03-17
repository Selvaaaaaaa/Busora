import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../state/app_providers.dart';
import '../../widgets/section_card.dart';

class ResetPasswordScreen extends ConsumerStatefulWidget {
  const ResetPasswordScreen({super.key});

  @override
  ConsumerState<ResetPasswordScreen> createState() =>
      _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends ConsumerState<ResetPasswordScreen> {
  final _emailController = TextEditingController();
  final _otpController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _otpSent = false;
  bool _working = false;

  @override
  void dispose() {
    _emailController.dispose();
    _otpController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 460),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: SectionCard(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text(
                    'Reset password',
                    style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 24),
                  TextField(
                    controller: _emailController,
                    decoration: const InputDecoration(labelText: 'Email'),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton(
                    onPressed: _working
                        ? null
                        : () async {
                            setState(() => _working = true);
                            try {
                              await ref
                                  .read(authControllerProvider)
                                  .sendOtp(
                                    email: _emailController.text.trim(),
                                    purpose: 'forgot_password',
                                  );
                              setState(() => _otpSent = true);
                            } finally {
                              if (mounted) {
                                setState(() => _working = false);
                              }
                            }
                          },
                    child: Text(_otpSent ? 'Resend OTP' : 'Send OTP'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _otpController,
                    decoration: const InputDecoration(labelText: 'OTP'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _passwordController,
                    obscureText: true,
                    decoration: const InputDecoration(
                      labelText: 'New password',
                    ),
                  ),
                  const SizedBox(height: 20),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: (!_otpSent || _working)
                          ? null
                          : () async {
                              setState(() => _working = true);
                              try {
                                await ref
                                    .read(authControllerProvider)
                                    .resetPassword(
                                      email: _emailController.text.trim(),
                                      otp: _otpController.text.trim(),
                                      newPassword: _passwordController.text,
                                    );
                                if (!context.mounted) return;
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('Password updated.'),
                                  ),
                                );
                                context.go('/login');
                              } finally {
                                if (mounted) {
                                  setState(() => _working = false);
                                }
                              }
                            },
                      child: Text(_working ? 'Updating...' : 'Update password'),
                    ),
                  ),
                  TextButton(
                    onPressed: () => context.go('/login'),
                    child: const Text('Back to sign in'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
