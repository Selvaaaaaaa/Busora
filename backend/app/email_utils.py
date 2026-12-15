import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from jinja2 import Template

from app.utils.env_loader import load_env

load_env()

EMAIL_HOST = os.getenv("EMAIL_HOST", "smtp.gmail.com")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587") or 587)
EMAIL_SENDER = os.getenv("EMAIL_SENDER", "")
EMAIL_USERNAME = os.getenv("EMAIL_USERNAME", "").strip() or EMAIL_SENDER
EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD", "")


def _render_template(template_name: str, context: dict) -> str:
    template_path = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "email_templates", template_name)
    )
    with open(template_path, "r", encoding="utf-8") as f:
        html_content = f.read()
    return Template(html_content).render(**context)


def send_template_email(to_email: str, subject: str, template_name: str, context: dict) -> None:
    if not all([EMAIL_HOST, EMAIL_PORT, EMAIL_SENDER, EMAIL_PASSWORD]):
        raise RuntimeError("SMTP not fully configured. Set EMAIL_HOST, EMAIL_PORT, EMAIL_SENDER, EMAIL_PASSWORD in .env")

    html_content = _render_template(template_name, context)

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = EMAIL_SENDER
    msg["To"] = to_email
    msg.attach(MIMEText(html_content, "html"))

    if EMAIL_PORT == 465:
        # SSL from the start (implicit TLS)
        with smtplib.SMTP_SSL(EMAIL_HOST, EMAIL_PORT, timeout=20) as server:
            server.login(EMAIL_USERNAME, EMAIL_PASSWORD)
            server.sendmail(EMAIL_SENDER, to_email, msg.as_string())
    else:
        # Submission ports such as 587 and 2525 use STARTTLS.
        with smtplib.SMTP(EMAIL_HOST, EMAIL_PORT, timeout=20) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(EMAIL_USERNAME, EMAIL_PASSWORD)
            server.sendmail(EMAIL_SENDER, to_email, msg.as_string())


def send_otp_email(to_email: str, name: str, otp: str, purpose: str = "register") -> None:
    if purpose in {"email_change", "delete_account"}:
        subject = "Confirm Busora email change" if purpose == "email_change" else "Confirm Busora account deletion"
        template_name = "otp_email.html"
    elif purpose == "forgot_password":
        subject = "Reset Your Busora Password"
        template_name = "otp_email_forgot.html"
    elif purpose == "login_2fa":
        subject = "Your Busora sign-in code"
        template_name = "otp_email_login.html"
    else:
        subject = "Your OTP Code for Busora Registration"
        template_name = "otp_email.html"

    send_template_email(
        to_email=to_email,
        subject=subject,
        template_name=template_name,
        context={"name": name, "otp": otp, "action": {"email_change":"email change", "delete_account":"account deletion"}.get(purpose, "registration")},
    )
