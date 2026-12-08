import asyncio
import html
import logging
from email.utils import parseaddr
from typing import Any, Callable, Dict, Optional

import resend

from app.core.config import get_settings
from app.core.logging import mask_email

logger = logging.getLogger("mcaet.email")

# Optional test sink for automated test suites
_test_email_hook: Optional[Callable[[Dict[str, Any]], None]] = None


def set_test_email_hook(hook: Optional[Callable[[Dict[str, Any]], None]]) -> None:
    global _test_email_hook
    _test_email_hook = hook


def _wrap_html_template(title: str, subtitle: str, body_html: str) -> str:
    safe_title = html.escape(title)
    safe_subtitle = html.escape(subtitle)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{safe_title}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F7FB;font-family:Inter,Roboto,Arial,sans-serif;color:#172B45;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;background:#FFFFFF;border-radius:12px;overflow:hidden;border:1px solid #E2E8F0;">
          <tr>
            <td style="background:linear-gradient(135deg,#123B66,#1D5D91);padding:24px 28px;color:#FFFFFF;">
              <div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;opacity:0.85;">
                Mahamaya College of Agricultural Engineering &amp; Technology (MCAET)
              </div>
              <div style="font-size:20px;font-weight:700;margin-top:6px;">{safe_title}</div>
              <div style="font-size:13px;opacity:0.9;margin-top:4px;">{safe_subtitle}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;font-size:15px;line-height:1.6;color:#172B45;">
              {body_html}
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;padding:18px 28px;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;">
              <div>MCAET, Akbarpur, Ambedkar Nagar, Uttar Pradesh - 224122</div>
              <div style="margin-top:4px;">Affiliated to Acharya Narendra Deva University of Agriculture &amp; Technology (ANDUAT), Ayodhya</div>
              <div style="margin-top:6px;">This is an automated institutional portal notification. Do not reply directly to this email.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


class EmailService:
    async def send_email(self, to_email: str, subject: str, html_body: str, template_name: str) -> bool:
        settings = get_settings()
        _, parsed_from = parseaddr(settings.RESEND_FROM_EMAIL)
        from_email = (parsed_from or settings.RESEND_FROM_EMAIL).strip()
        payload = {
            "from": f"{settings.RESEND_FROM_NAME} <{from_email}>",
            "to": [to_email],
            "subject": subject,
            "html": html_body,
            "template": template_name,
        }

        if _test_email_hook is not None:
            _test_email_hook(payload)

        if not settings.resend_configured:
            logger.info("Resend not configured; skipped external send (%s) for %s", template_name, mask_email(to_email))
            return False

        try:
            resend.api_key = settings.RESEND_API_KEY
            await asyncio.to_thread(
                resend.Emails.send,
                {
                    "from": payload["from"],
                    "to": payload["to"],
                    "subject": payload["subject"],
                    "html": payload["html"],
                },
            )
            logger.info("Sent email template=%s to=%s", template_name, mask_email(to_email))
            return True
        except Exception as exc:
            logger.error("Failed sending email template=%s to=%s error=%s", template_name, mask_email(to_email), str(exc))
            return False

    async def send_welcome_email(self, to_email: str, full_name: str, role: str) -> bool:
        name = html.escape(full_name)
        role_label = html.escape(role.title())
        body = (
            f"<p>Dear {name},</p>"
            f"<p>Welcome to the <strong>MCAET Academic Record Management Portal</strong>. "
            f"Your {role_label} account has been created.</p>"
            "<p>Please complete your email verification and profile details to continue.</p>"
        )
        return await self.send_email(
            to_email,
            "Welcome to MCAET Academic Record Portal",
            _wrap_html_template("Welcome to MCAET Portal", "Academic Record Management System", body),
            "welcome",
        )

    async def send_email_verification(self, to_email: str, full_name: str, otp: str, verify_url: str) -> bool:
        name = html.escape(full_name)
        safe_otp = html.escape(otp)
        safe_url = html.escape(verify_url)
        body = (
            f"<p>Dear {name},</p>"
            "<p>Use the verification code below to verify your email address for the MCAET Academic Record Portal. "
            "This code expires in <strong>15 minutes</strong>.</p>"
            f"<div style='margin:20px 0;padding:16px;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;text-align:center;'>"
            f"<span style='font-size:28px;font-weight:700;letter-spacing:6px;color:#123B66;'>{safe_otp}</span>"
            "</div>"
            f"<p>Or open your verification screen: <a href='{safe_url}' style='color:#2563EB;'>Verify Email</a></p>"
            "<p style='color:#64748B;font-size:13px;'>If you did not initiate this request, you can ignore this message.</p>"
        )
        return await self.send_email(
            to_email,
            "Verify Your Email - MCAET Academic Portal",
            _wrap_html_template("Email Verification", "Confirm your institutional email address", body),
            "email_verification",
        )

    async def send_student_registration_confirmation(self, to_email: str, full_name: str, enrollment_number: str) -> bool:
        body = (
            f"<p>Dear {html.escape(full_name)},</p>"
            f"<p>Your student account (Enrollment No: <strong>{html.escape(enrollment_number)}</strong>) has been registered and verified.</p>"
            "<p>Next step: Complete your multi-step academic profile, upload required documents, and submit your application for professor verification.</p>"
        )
        return await self.send_email(
            to_email,
            "Student Registration Confirmed - MCAET",
            _wrap_html_template("Student Registration Confirmed", "Complete your academic profile", body),
            "student_registration_confirmation",
        )

    async def send_professor_registration_confirmation(self, to_email: str, full_name: str, employee_id: str, department: str) -> bool:
        body = (
            f"<p>Dear {html.escape(full_name)},</p>"
            f"<p>Your faculty registration (Employee ID: <strong>{html.escape(employee_id)}</strong>, "
            f"Department: <strong>{html.escape(department)}</strong>) has been received.</p>"
            "<p>Your account is currently <strong>pending administrator approval</strong>. You will be notified once verified and assigned.</p>"
        )
        return await self.send_email(
            to_email,
            "Faculty Registration Received - Pending Admin Approval",
            _wrap_html_template("Faculty Registration Received", "Administrator verification pending", body),
            "professor_registration_confirmation",
        )

    async def send_professor_approval(self, to_email: str, full_name: str) -> bool:
        body = (
            f"<p>Dear {html.escape(full_name)},</p>"
            "<p>Your faculty account on the <strong>MCAET Academic Record Portal</strong> has been "
            "<span style='color:#15803D;font-weight:700;'>approved</span> by the Administrator.</p>"
            "<p>You may now sign in to review student academic records within your assigned departments, programmes, years, and sections.</p>"
        )
        return await self.send_email(
            to_email,
            "Faculty Account Approved - MCAET Portal",
            _wrap_html_template("Faculty Account Approved", "You can now access verification workflows", body),
            "professor_approval",
        )

    async def send_professor_rejection(self, to_email: str, full_name: str, reason: str) -> bool:
        body = (
            f"<p>Dear {html.escape(full_name)},</p>"
            "<p>Your faculty registration could not be approved at this time.</p>"
            f"<p><strong>Remarks:</strong> {html.escape(reason)}</p>"
            "<p>Please contact the MCAET Academic Office if you believe this is an error.</p>"
        )
        return await self.send_email(
            to_email,
            "Faculty Registration Status Update - MCAET",
            _wrap_html_template("Faculty Registration Update", "Administrator review decision", body),
            "professor_rejection",
        )

    async def send_student_record_submission(self, to_email: str, full_name: str, enrollment_number: str) -> bool:
        body = (
            f"<p>Dear {html.escape(full_name)},</p>"
            f"<p>Your academic record application (Enrollment: <strong>{html.escape(enrollment_number)}</strong>) "
            "has been submitted and routed to your assigned faculty verifier.</p>"
            "<p>You can track live verification status inside the mobile portal.</p>"
        )
        return await self.send_email(
            to_email,
            "Academic Record Application Submitted - MCAET",
            _wrap_html_template("Application Submitted", "Forwarded for faculty verification", body),
            "student_record_submission",
        )

    async def send_academic_record_approval(self, to_email: str, full_name: str, stage: str, remarks: str = "") -> bool:
        remark_html = f"<p><strong>Remarks:</strong> {html.escape(remarks)}</p>" if remarks else ""
        body = (
            f"<p>Dear {html.escape(full_name)},</p>"
            f"<p>Your academic record has been <span style='color:#15803D;font-weight:700;'>approved</span> "
            f"at the <strong>{html.escape(stage)}</strong> stage.</p>"
            f"{remark_html}"
        )
        return await self.send_email(
            to_email,
            f"Academic Record Approved ({stage}) - MCAET",
            _wrap_html_template("Academic Record Approved", f"Stage: {stage}", body),
            "academic_record_approval",
        )

    async def send_academic_record_rejection(self, to_email: str, full_name: str, stage: str, reason: str) -> bool:
        body = (
            f"<p>Dear {html.escape(full_name)},</p>"
            f"<p>Your academic record was <span style='color:#DC2626;font-weight:700;'>rejected</span> at the <strong>{html.escape(stage)}</strong> stage.</p>"
            f"<p><strong>Reason:</strong> {html.escape(reason)}</p>"
            "<p>Please review the remarks in your portal dashboard.</p>"
        )
        return await self.send_email(
            to_email,
            f"Academic Record Rejected ({stage}) - MCAET",
            _wrap_html_template("Academic Record Rejected", f"Stage: {stage}", body),
            "academic_record_rejection",
        )

    async def send_correction_request(self, to_email: str, full_name: str, target_section: str, remarks: str) -> bool:
        body = (
            f"<p>Dear {html.escape(full_name)},</p>"
            f"<p>A faculty reviewer has requested corrections on your <strong>{html.escape(target_section)}</strong> record.</p>"
            f"<p><strong>Reviewer Remarks:</strong> {html.escape(remarks)}</p>"
            "<p>Please update the flagged details or documents and resubmit for verification.</p>"
        )
        return await self.send_email(
            to_email,
            "Action Required: Academic Record Correction Request",
            _wrap_html_template("Correction Requested", "Please update and resubmit", body),
            "correction_request",
        )

    async def send_password_reset(self, to_email: str, full_name: str, otp: str, reset_url: str) -> bool:
        body = (
            f"<p>Dear {html.escape(full_name)},</p>"
            "<p>We received a request to reset your MCAET portal password. Use this one-time code within <strong>15 minutes</strong>:</p>"
            f"<div style='margin:20px 0;padding:16px;background:#FEF3C7;border:1px solid #FDE68A;border-radius:8px;text-align:center;'>"
            f"<span style='font-size:28px;font-weight:700;letter-spacing:6px;color:#92400E;'>{html.escape(otp)}</span>"
            "</div>"
            f"<p>Reset link: <a href='{html.escape(reset_url)}' style='color:#2563EB;'>Reset Password</a></p>"
            "<p>If you did not request a password reset, please secure your account immediately.</p>"
        )
        return await self.send_email(
            to_email,
            "Password Reset Request - MCAET Portal",
            _wrap_html_template("Password Reset", "Time-limited security code", body),
            "password_reset",
        )

    async def send_security_notification(self, to_email: str, full_name: str, event_summary: str) -> bool:
        body = (
            f"<p>Dear {html.escape(full_name)},</p>"
            f"<p>Security alert on your MCAET Academic Portal account: <strong>{html.escape(event_summary)}</strong>.</p>"
            "<p>If this was not you, reset your password and notify the MCAET system administrator immediately.</p>"
        )
        return await self.send_email(
            to_email,
            "Security Notification - MCAET Academic Portal",
            _wrap_html_template("Security Alert", "Account activity notification", body),
            "security_notification",
        )


    async def send_institutional_alert(
        self,
        to_email: str,
        full_name: str,
        title: str,
        subtitle: str,
        message: str,
        template_name: str = "institutional_notification",
    ) -> bool:
        body = (
            f"<p>Dear {html.escape(full_name)},</p>"
            f"<p>{html.escape(message)}</p>"
            "<p>Please open your MCAET Portal dashboard for complete details.</p>"
        )
        return await self.send_email(
            to_email,
            f"{title} - MCAET Portal",
            _wrap_html_template(title, subtitle, body),
            template_name,
        )


email_service = EmailService()
