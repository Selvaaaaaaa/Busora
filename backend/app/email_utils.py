import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from jinja2 import Template

from app.utils.env_loader import load_env

load_env()

EMAIL_HOST = os.getenv("EMAIL_HOST", "")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "0") or 0)
EMAIL_SENDER = os.getenv("EMAIL_SENDER", "")
EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD", "")


def _validate_email_config() -> None:
    missing = []
    if not EMAIL_HOST:
        missing.append("EMAIL_HOST")
    if not EMAIL_PORT:
        missing.append("EMAIL_PORT")
    if not EMAIL_SENDER:
        missing.append("EMAIL_SENDER")
    if not EMAIL_PASSWORD:
        missing.append("EMAIL_PASSWORD")

    if missing:
        raise RuntimeError(f"Missing email config: {', '.join(missing)}")


def send_template_email(to_email: str, subject: str, template_name: str, context: dict):
    _validate_email_config()
    template_path = os.path.join(os.path.dirname(__file__), 'email_templates', template_name)
    template_path = os.path.abspath(template_path)

    with open(template_path, 'r', encoding='utf-8') as f:
        html_content = f.read()

    template = Template(html_content)
    rendered_html = template.render(**context)

    msg = MIMEMultipart('alternative')
    msg['Subject'] = subject
    msg['From'] = EMAIL_SENDER
    msg['To'] = to_email
    part = MIMEText(rendered_html, 'html')
    msg.attach(part)

    try:
        if EMAIL_PORT == 465:
            with smtplib.SMTP_SSL(EMAIL_HOST, EMAIL_PORT) as server:
                server.set_debuglevel(1)  # 👈 ADD THIS
                server.login(EMAIL_SENDER, EMAIL_PASSWORD)
                server.sendmail(EMAIL_SENDER, to_email, msg.as_string())
        else:
            with smtplib.SMTP(EMAIL_HOST, EMAIL_PORT) as server:
                server.set_debuglevel(1)  # 👈 ADD THIS
                server.ehlo()
                server.starttls()
                server.login(EMAIL_SENDER, EMAIL_PASSWORD)
                server.sendmail(EMAIL_SENDER, to_email, msg.as_string())
        print("✅ EMAIL SENT")
    except Exception as e:
        print("❌ EMAIL ERROR FULL:", repr(e))
        raise



def send_otp_email(to_email: str, name: str, otp: str, purpose: str = "register"):
    if purpose == "register":
        subject = 'Your OTP Code for YatraOne Registration'
        template_name = 'otp_email.html'
    elif purpose == "forgot_password":
        subject = 'Reset Your YatraOne Password'
        template_name = 'otp_email_forgot.html'
    else:
        subject = 'Your OTP Code for YatraOne'
        template_name = 'otp_email.html'

    send_template_email(
        to_email=to_email,
        subject=subject,
        template_name=template_name,
        context={'name': name, 'otp': otp}
    )
