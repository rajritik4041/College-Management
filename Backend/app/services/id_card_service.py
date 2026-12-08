import base64
import io
import secrets
from typing import Any, Dict

import segno
from fpdf import FPDF
from fpdf.enums import XPos, YPos

from app.core.config import get_settings
from app.core.exceptions import ForbiddenException, NotFoundException
from app.core.security import utc_now
from app.models.enums import AccountApprovalStatus, DocumentType
from app.services.audit_service import log_audit_event
from app.services.cloudinary_service import cloudinary_service


def _build_qr_png_bytes(url: str, scale: int = 5) -> bytes:
    qr = segno.make(url, error="M")
    buf = io.BytesIO()
    qr.save(buf, kind="png", scale=scale, border=2, dark="#123B66", light="#FFFFFF")
    return buf.getvalue()


class IdCardService:
    async def get_or_issue_student_id_card(self, db: Any, user: Dict[str, Any], student: Dict[str, Any], *, public_verify_base: str = "") -> Dict[str, Any]:
        if student.get("approval_status") != AccountApprovalStatus.APPROVED.value:
            raise ForbiddenException(
                "Digital Student ID Card is only active for approved students.",
                code="ID_CARD_NOT_APPROVED",
            )

        card = await db["id_cards"].find_one({"student_id": student["_id"]})
        now = utc_now()
        if not card:
            card_number = f"MCAET-{student.get('admission_year', 2026)}-{str(student['_id'])[-6:].upper()}"
            token = secrets.token_urlsafe(24)
            card = {
                "student_id": student["_id"],
                "user_id": user["_id"],
                "card_number": card_number,
                "verification_token": token,
                "is_active": True,
                "issued_at": now,
                "updated_at": now,
            }
            res = await db["id_cards"].insert_one(card)
            card["_id"] = res.inserted_id
            await log_audit_event(
                db,
                actor_user_id=str(user["_id"]),
                actor_role="student",
                action="id_card_issued",
                resource_type="id_card",
                resource_id=str(card["_id"]),
                details={"card_number": card_number},
            )

        settings = get_settings()
        base = public_verify_base.rstrip("/") or settings.FRONTEND_APP_URL.rstrip("/")
        verify_url = f"{base}{settings.API_V1_PREFIX}/id-cards/verify-page/{card['verification_token']}"
        verify_api_url = f"{base}{settings.API_V1_PREFIX}/id-cards/verify/{card['verification_token']}"

        dept = await db["departments"].find_one({"code": student.get("department_code")})
        prog = await db["programmes"].find_one({"code": student.get("programme_code")})
        photo_doc = await db["documents"].find_one(
            {"student_id": student["_id"], "document_type": DocumentType.PROFILE_PHOTO.value, "is_active": True},
            sort=[("created_at", -1)],
        )
        photo_url = cloudinary_service.generate_signed_access_url(photo_doc, expires_in_seconds=600) if photo_doc else None

        qr_bytes = _build_qr_png_bytes(verify_url)
        qr_data_uri = "data:image/png;base64," + base64.b64encode(qr_bytes).decode("ascii")

        return {
            "id": str(card["_id"]),
            "card_number": card["card_number"],
            "verification_token": card["verification_token"],
            "verification_url": verify_url,
            "verification_api_url": verify_api_url,
            "qr_data_uri": qr_data_uri,
            "college_name": "Mahamaya College of Agricultural Engineering & Technology (MCAET)",
            "university_name": "Acharya Narendra Deva University of Agriculture & Technology (ANDUAT), Ayodhya",
            "full_name": student.get("full_name", ""),
            "enrollment_number": student.get("enrollment_number", ""),
            "department_code": student.get("department_code", ""),
            "department_name": dept.get("name") if dept else student.get("department_code", ""),
            "programme_code": student.get("programme_code", ""),
            "programme_name": prog.get("name") if prog else student.get("programme_code", ""),
            "admission_year": student.get("admission_year"),
            "current_semester": student.get("current_semester"),
            "section_name": student.get("section_name", ""),
            "photo_url": photo_url,
            "is_active": bool(card.get("is_active", True)),
            "issued_at": card["issued_at"].isoformat() if hasattr(card["issued_at"], "isoformat") else str(card["issued_at"]),
        }

    async def generate_id_card_pdf_bytes(self, db: Any, user: Dict[str, Any], student: Dict[str, Any], *, public_verify_base: str = "") -> bytes:
        card_data = await self.get_or_issue_student_id_card(db, user, student, public_verify_base=public_verify_base)
        qr_bytes = _build_qr_png_bytes(card_data["verification_url"], scale=4)

        pdf = FPDF(orientation="L", unit="mm", format="A5")
        pdf.set_auto_page_break(auto=False)
        pdf.add_page()

        # Header Banner
        pdf.set_fill_color(18, 59, 102)
        pdf.rect(10, 10, 190, 28, style="F")
        pdf.set_xy(14, 14)
        pdf.set_text_color(255, 255, 255)
        pdf.set_font("Helvetica", style="B", size=12)
        pdf.cell(182, 6, "MAHAMAYA COLLEGE OF AGRICULTURAL ENGINEERING & TECHNOLOGY (MCAET)", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_x(14)
        pdf.set_font("Helvetica", size=9)
        pdf.cell(182, 5, "Akbarpur, Ambedkar Nagar, U.P. - 224122 | Affiliated to ANDUAT, Kumarganj, Ayodhya", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_x(14)
        pdf.set_font("Helvetica", style="B", size=10)
        pdf.cell(182, 6, f"DIGITAL STUDENT IDENTITY CARD   |   Card No: {card_data['card_number']}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

        # Border box
        pdf.set_draw_color(18, 59, 102)
        pdf.rect(10, 10, 190, 126)

        # Student identity rows (ONLY authorized fields; NO PII like email/mobile/DOB/address)
        pdf.set_text_color(23, 43, 69)
        y = 44
        fields = [
            ("Student Name", str(card_data["full_name"])),
            ("Enrollment No.", str(card_data["enrollment_number"])),
            ("Department", f"{card_data['department_name']} ({card_data['department_code']})"),
            ("Programme", str(card_data["programme_name"])),
            ("Admission Year", str(card_data["admission_year"])),
            ("Semester / Sec", f"Semester {card_data['current_semester']}  |  Section {card_data['section_name']}"),
            ("Identity Status", "VERIFIED & ACTIVE"),
        ]
        for label, val in fields:
            pdf.set_xy(16, y)
            pdf.set_font("Helvetica", style="B", size=10)
            pdf.cell(38, 7, f"{label}:")
            pdf.set_font("Helvetica", size=10)
            pdf.cell(92, 7, val[:54])
            y += 9

        # Embed QR Code on right
        pdf.image(io.BytesIO(qr_bytes), x=150, y=46, w=42, h=42)
        pdf.set_xy(146, 91)
        pdf.set_font("Helvetica", size=7.5)
        pdf.set_text_color(71, 85, 105)
        pdf.cell(50, 5, "Scan QR to verify identity", align="C")

        pdf.set_xy(14, 124)
        pdf.set_font("Helvetica", size=8)
        pdf.cell(182, 5, f"Verification Token: {card_data['verification_token']}  |  Official Institutional ID", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

        raw = pdf.output()
        return bytes(raw) if isinstance(raw, (bytes, bytearray)) else raw.encode("latin1")

    async def verify_public_token(self, db: Any, token: str) -> Dict[str, Any]:
        card = await db["id_cards"].find_one({"verification_token": token.strip(), "is_active": True})
        if not card:
            raise NotFoundException("Invalid or revoked Digital ID verification token")

        student = await db["students"].find_one({"_id": card["student_id"]})
        if not student or student.get("approval_status") != AccountApprovalStatus.APPROVED.value:
            raise NotFoundException("Student ID is not currently active or approved")

        user = await db["users"].find_one({"_id": student["user_id"]}, {"status": 1})
        if user and user.get("status") == "suspended":
            raise NotFoundException("Student ID is suspended")

        dept = await db["departments"].find_one({"code": student.get("department_code")})
        prog = await db["programmes"].find_one({"code": student.get("programme_code")})

        # STRICT SANITIZED PAYLOAD: Expose ONLY authorized public identity metadata.
        # NEVER include email, mobile_number, date_of_birth, address, documents, or academic results.
        return {
            "valid": True,
            "card_number": card["card_number"],
            "college_name": "Mahamaya College of Agricultural Engineering & Technology (MCAET)",
            "university_name": "Acharya Narendra Deva University of Agriculture & Technology (ANDUAT), Ayodhya",
            "full_name": student.get("full_name", ""),
            "enrollment_number": student.get("enrollment_number", ""),
            "department": f"{dept.get('name')} ({student.get('department_code')})" if dept else student.get("department_code", ""),
            "programme": prog.get("name") if prog else student.get("programme_code", ""),
            "admission_year": student.get("admission_year"),
            "current_semester": student.get("current_semester"),
            "section_name": student.get("section_name", ""),
            "status": "Verified Active Student",
        }


id_card_service = IdCardService()
