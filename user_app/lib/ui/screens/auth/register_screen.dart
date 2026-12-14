import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../state/app_providers.dart';
import '../../widgets/section_card.dart';

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _firstNameController = TextEditingController();
  final _lastNameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();
  final _otpController = TextEditingController();
  bool _otpSent = false;
  String? _registrationProof;
  bool get _otpVerified => _registrationProof != null;
  bool _working = false;

  @override
  void dispose() {
    _firstNameController.dispose();
    _lastNameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _passwordController.dispose();
    _otpController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 520),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: SectionCard(
              child: Form(
                key: _formKey,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(
                      'Create account',
                      style: Theme.of(context).textTheme.headlineMedium
                          ?.copyWith(fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 24),
                    TextFormField(
                      controller: _firstNameController,
                      decoration: const InputDecoration(
                        labelText: 'First name',
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _lastNameController,
                      decoration: const InputDecoration(labelText: 'Last name'),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _emailController,
                      enabled: !_working,
                      onChanged: (_) => setState(() {
                        _registrationProof = null;
                        _otpSent = false;
                      }),
                      decoration: const InputDecoration(labelText: 'Email'),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: <Widget>[
                        Expanded(
                          child: TextFormField(
                            controller: _otpController,
                            decoration: const InputDecoration(labelText: 'OTP'),
                          ),
                        ),
                        const SizedBox(width: 12),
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
                                          purpose: 'register',
                                        );
                                    if (!context.mounted) return;
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                        content: Text('OTP sent.'),
                                      ),
                                    );
                                    setState(() {
                                      _otpSent = true;
                                      _registrationProof = null;
                                    });
                                  } finally {
                                    if (mounted) {
                                      setState(() => _working = false);
                                    }
                                  }
                                },
                          child: Text(_otpSent ? 'Resend OTP' : 'Send OTP'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton(
                      onPressed: (!_otpSent || _working)
                          ? null
                          : () async {
                              setState(() => _working = true);
                              try {
                                final proof = await ref
                                    .read(authControllerProvider)
                                    .verifyOtp(
                                      email: _emailController.text.trim(),
                                      otp: _otpController.text.trim(),
                                      purpose: 'register',
                                    );
                                if (!context.mounted) return;
                                if (proof == null) {
                                  throw StateError(
                                    'Registration proof missing',
                                  );
                                }
                                setState(() => _registrationProof = proof);
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('OTP verified.'),
                                  ),
                                );
                              } finally {
                                if (mounted) {
                                  setState(() => _working = false);
                                }
                              }
                            },
                      child: Text(_otpVerified ? 'OTP Verified' : 'Verify OTP'),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _phoneController,
                      decoration: const InputDecoration(labelText: 'Phone'),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _passwordController,
                      obscureText: true,
                      decoration: const InputDecoration(labelText: 'Password'),
                    ),
                    const SizedBox(height: 20),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: (!_otpVerified || _working)
                            ? null
                            : () async {
                                setState(() => _working = true);
                                try {
                                  await ref
                                      .read(authControllerProvider)
                                      .register(
                                        firstName: _firstNameController.text
                                            .trim(),
                                        lastName: _lastNameController.text
                                            .trim(),
                                        email: _emailController.text.trim(),
                                        password: _passwordController.text,
                                        registrationProof: _registrationProof!,
                                        phone: _phoneController.text.trim(),
                                      );
                                  if (!context.mounted) return;
                                  context.go('/dashboard');
                                } finally {
                                  if (mounted) {
                                    setState(() => _working = false);
                                  }
                                }
                              },
                        child: Text(
                          _working ? 'Creating account...' : 'Create account',
                        ),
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
      ),
    );
  }
}
