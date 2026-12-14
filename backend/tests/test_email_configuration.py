import os
import runpy
import unittest
from pathlib import Path
from unittest.mock import patch


class EmailConfigurationTests(unittest.TestCase):
    def test_login_is_independent_from_the_envelope_sender(self):
        module = Path(__file__).parents[1] / "app" / "email_utils.py"
        for port, configured_login, expected_login, transport in (
            (2525, "  sandbox-user  ", "sandbox-user", "SMTP"),
            (465, "sandbox-user", "sandbox-user", "SMTP_SSL"),
            (587, None, "sender@example.invalid", "SMTP"),
            (587, "  ", "sender@example.invalid", "SMTP"),
        ):
            with self.subTest(port=port, configured_login=configured_login):
                env = {
                    "PYTHON_DOTENV_DISABLED": "1",
                    "EMAIL_HOST": "mail.example.invalid",
                    "EMAIL_PORT": str(port),
                    "EMAIL_SENDER": "sender@example.invalid",
                    "EMAIL_PASSWORD": "test-only-password",
                }
                if configured_login is not None:
                    env["EMAIL_USERNAME"] = configured_login
                with patch.dict(os.environ, env, clear=True):
                    mail = runpy.run_path(str(module))
                with patch(f"smtplib.{transport}") as smtp:
                    server = smtp.return_value.__enter__.return_value
                    mail["send_otp_email"]("recipient@example.invalid", "Fixture", "123456")
                    smtp.assert_called_once_with("mail.example.invalid", port, timeout=20)
                    server.login.assert_called_once_with(expected_login, "test-only-password")
                    sender, recipient, message = server.sendmail.call_args.args
                    self.assertEqual(sender, "sender@example.invalid")
                    self.assertEqual(recipient, "recipient@example.invalid")
                    self.assertIn("From: sender@example.invalid", message)
                    self.assertEqual(server.starttls.called, transport == "SMTP")
