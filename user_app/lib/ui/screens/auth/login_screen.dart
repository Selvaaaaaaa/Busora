import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../state/app_providers.dart';
import '../../widgets/section_card.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _codeController = TextEditingController();
  String? _challengeEmail;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _codeController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    return Scaffold(
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 460),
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
                      'Busora',
                      style: Theme.of(context).textTheme.headlineMedium
                          ?.copyWith(fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Sign in to the live transit dashboard.',
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                    const SizedBox(height: 24),
                    TextFormField(
                      controller: _emailController,
                      decoration: const InputDecoration(labelText: 'Email'),
                      validator: (value) => (value == null || value.isEmpty)
                          ? 'Email is required'
                          : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _passwordController,
                      decoration: const InputDecoration(labelText: 'Password'),
                      obscureText: true,
                      validator: (value) => (value == null || value.isEmpty)
                          ? 'Password is required'
                          : null,
                    ),
                    if (_challengeEmail != null)
                      TextFormField(
                        controller: _codeController,
                        keyboardType: TextInputType.number,
                        autofillHints: const [AutofillHints.oneTimeCode],
                        decoration: const InputDecoration(
                          labelText: 'Sign-in code from email',
                        ),
                        validator: (value) =>
                            _challengeEmail == _emailController.text.trim() &&
                                !RegExp(r'^\d{6}$').hasMatch(value ?? '')
                            ? 'Enter the six-digit code'
                            : null,
                      ),
                    const SizedBox(height: 20),
                    if (auth.errorMessage != null)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Text(
                          auth.errorMessage!,
                          style: TextStyle(
                            color: Theme.of(context).colorScheme.error,
                          ),
                        ),
                      ),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: auth.loading
                            ? null
                            : () async {
                                if (!_formKey.currentState!.validate()) {
                                  return;
                                }
                                try {
                                  await ref
                                      .read(authControllerProvider)
                                      .login(
                                        email: _emailController.text.trim(),
                                        password: _passwordController.text,
                                        code:
                                            _challengeEmail ==
                                                _emailController.text.trim()
                                            ? _codeController.text.trim()
                                            : null,
                                      );
                                  if (!context.mounted) return;
                                  final user = ref
                                      .read(authControllerProvider)
                                      .user;
                                  context.go(
                                    user?.role == 'admin'
                                        ? '/admin'
                                        : '/dashboard',
                                  );
                                } on DioException catch (error) {
                                  if (mounted &&
                                      error.response?.statusCode == 428) {
                                    setState(() {
                                      _challengeEmail = _emailController.text
                                          .trim();
                                      _codeController.clear();
                                    });
                                  }
                                } catch (_) {}
                              },
                        child: Text(auth.loading ? 'Signing in...' : 'Sign in'),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Wrap(
                      spacing: 8,
                      children: <Widget>[
                        TextButton(
                          onPressed: () => context.go('/register'),
                          child: const Text('Create account'),
                        ),
                        TextButton(
                          onPressed: () => context.go('/reset-password'),
                          child: const Text('Reset password'),
                        ),
                      ],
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
