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

    try:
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

        print(f"✅ EMAIL SENT to {to_email} via {EMAIL_HOST}:{EMAIL_PORT}")

    except smtplib.SMTPAuthenticationError as e:
        print(f"❌ SMTP AUTH FAILED: {e} — check EMAIL_SENDER / EMAIL_PASSWORD (use Gmail App Password)")
        raise
    except Exception as e:
        print(f"❌ SMTP ERROR: {repr(e)}")
        raise


def send_otp_email(to_email: str, name: str, otp: str, purpose: str = "register") -> None:
    if purpose == "forgot_password":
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
        context={"name": name, "otp": otp},
    )
