import 'package:flutter/material.dart';
import '../services/auth_service.dart';
import '../services/session_service.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  final _codeController = TextEditingController();
  String? _challengeEmail;
  bool _loading = false;
  String? _error;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _codeController.dispose();
    super.dispose();
  }

  Future<void> _login() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    bool shouldUpdate = true;
    final email = _emailController.text.trim();
    try {
      final res = await AuthService.login(
        email,
        _passwordController.text.trim(),
        code: _challengeEmail == email ? _codeController.text.trim() : null,
      );
      if (!mounted) shouldUpdate = false;
      // Use 'user' object from backend response for userId
      final user = res['user'] ?? {};
      final userId = user['id'] ?? '';
      final token = res['access_token'] ?? res['token'] ?? '';
      if (shouldUpdate && userId.isEmpty) {
        setState(() {
          _error = 'User ID missing in response.';
        });
      } else if (shouldUpdate &&
          (res['approved'] == false || user['approved'] == false)) {
        setState(() {
          _error = 'Account pending admin approval.';
        });
      } else if (shouldUpdate) {
        await SessionService.saveSession(
          token: token,
          refreshToken: res['refresh_token'] as String,
          sessionKey: res['session_key'] as String,
          userId: userId,
        );
        if (!mounted) shouldUpdate = false;
        if (shouldUpdate) {
          Navigator.of(context).pushNamedAndRemoveUntil(
            '/main',
            (route) => false,
            arguments: userId,
          );
        }
      }
    } on DriverSecondFactorRequired {
      if (mounted) {
        setState(() {
          _challengeEmail = email;
          _codeController.clear();
        });
      }
    } catch (e) {
      if (!mounted) shouldUpdate = false;
      if (shouldUpdate) {
        setState(() {
          _error = e.toString();
        });
      }
    } finally {
      if (mounted && shouldUpdate) {
        setState(() {
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final horizontalPadding = media.size.width < 360 ? 16.0 : 24.0;
    return Scaffold(
      appBar: AppBar(
        title: Text('Driver Login',
            style: Theme.of(context).textTheme.headlineMedium),
        centerTitle: true,
        elevation: 0,
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            child: Padding(
              padding: EdgeInsets.symmetric(
                  horizontal: horizontalPadding, vertical: 24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: Card(
                  elevation: 3,
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(28)),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                        vertical: 32, horizontal: 24),
                    child: Form(
                      key: _formKey,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Icon(Icons.directions_bus,
                              size: 56,
                              color: Theme.of(context).colorScheme.primary,
                              semanticLabel: 'App Icon'),
                          const SizedBox(height: 20),
                          Text('Welcome, Driver!',
                              style: Theme.of(context).textTheme.headlineMedium,
                              textAlign: TextAlign.center),
                          const SizedBox(height: 28),
                          TextFormField(
                            controller: _emailController,
                            style: Theme.of(context).textTheme.bodyLarge,
                            decoration: InputDecoration(
                              labelText: 'Email',
                              prefixIcon: const Icon(Icons.email_outlined),
                              border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(16)),
                              filled: true,
                            ),
                            keyboardType: TextInputType.emailAddress,
                            autofillHints: const [
                              AutofillHints.username,
                              AutofillHints.email
                            ],
                            validator: (val) => val == null || val.isEmpty
                                ? 'Enter your email'
                                : null,
                            textInputAction: TextInputAction.next,
                          ),
                          const SizedBox(height: 18),
                          TextFormField(
                            controller: _passwordController,
                            style: Theme.of(context).textTheme.bodyLarge,
                            decoration: InputDecoration(
                              labelText: 'Password',
                              prefixIcon: const Icon(Icons.lock_outline),
                              border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(16)),
                              filled: true,
                            ),
                            obscureText: true,
                            autofillHints: const [AutofillHints.password],
                            validator: (val) => val == null || val.isEmpty
                                ? 'Enter your password'
                                : null,
                            textInputAction: TextInputAction.done,
                            onFieldSubmitted: (_) => _login(),
                          ),
                          const SizedBox(height: 18),
                          if (_challengeEmail != null)
                            TextFormField(
                              controller: _codeController,
                              keyboardType: TextInputType.number,
                              autofillHints: const [AutofillHints.oneTimeCode],
                              decoration: const InputDecoration(
                                  labelText: 'Sign-in code from email'),
                              validator: (value) => _challengeEmail ==
                                          _emailController.text.trim() &&
                                      !RegExp(r'^\d{6}$').hasMatch(value ?? '')
                                  ? 'Enter the six-digit code'
                                  : null,
                            ),
                          AnimatedSwitcher(
                            duration: const Duration(milliseconds: 300),
                            child: _error != null
                                ? Text(_error!,
                                    key: ValueKey(_error),
                                    style: TextStyle(
                                        color:
                                            Theme.of(context).colorScheme.error,
                                        fontWeight: FontWeight.w600))
                                : const SizedBox.shrink(),
                          ),
                          const SizedBox(height: 18),
                          ElevatedButton.icon(
                            icon: _loading
                                ? const SizedBox(
                                    width: 20,
                                    height: 20,
                                    child: CircularProgressIndicator(
                                        strokeWidth: 2, color: Colors.white),
                                  )
                                : const Icon(Icons.login),
                            label: Text(_loading ? 'Logging in...' : 'Login'),
                            onPressed: _loading ? null : _login,
                            style: Theme.of(context)
                                .elevatedButtonTheme
                                .style
                                ?.copyWith(
                                  minimumSize: WidgetStateProperty.all(
                                      const Size.fromHeight(48)),
                                ),
                          ),
                        ],
                      ),
                    ),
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
