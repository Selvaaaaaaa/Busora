---
description: "Review and validate SMS sending functionality in this project"
name: "Check SMS Function"
argument-hint: "Optional: endpoint, file path, or flow to inspect (e.g., auth OTP)"
agent: "agent"
---
Audit the project's SMS functionality and report whether it is correct, reliable, and production-ready.

Focus on:
1. Where SMS is triggered (routes/services/background jobs).
2. Provider integration correctness (API client setup, credentials, environment variables, region/sender config).
3. Message flow correctness (OTP/token generation, expiry, retry, idempotency, duplicate sends).
4. Error handling and fallback behavior (timeouts, provider failures, partial failures).
5. Security and privacy risks (secret leakage, logging sensitive values, abuse vectors).
6. Rate limiting and anti-spam protections.
7. Test coverage and missing tests for SMS paths.

Output format:
- Summary: one short paragraph.
- Findings: severity-ordered list with file references and concise impact.
- Gaps: missing implementation details or missing configuration.
- Suggested fixes: concrete code-level recommendations.
- Validation steps: exact checks/tests to run.

If the user provided extra scope text, prioritize that scope first.
If no SMS implementation is found, explicitly state that and list likely locations searched.
