import csv
import io
from typing import Any, Dict, List, Optional, Tuple

from fpdf import FPDF
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill

from app.core.exceptions import AppException
from app.core.security import utc_now
from app.services.audit_service import log_audit_event

EXPORT_COLUMN_LABELS: Dict[str, str] = {
    "full_name": "Full Name",
    "father_name": "Father's Name",
    "mother_name": "Mother's Name",
    "enrollment_number": "Enrollment Number",
    "email": "Email",
    "mobile_number": "Mobile Number",
    "department": "Department",
    "programme": "Programme",
    "admission_year": "Admission Year",
    "study_year": "Study Year",
    "current_semester": "Current Semester",
    "section": "Section",
    "date_of_birth": "Date of Birth",
    "address": "Address",
    "category": "Category",
    "tenth_marks": "10th Marks",
    "twelfth_marks": "12th Marks",
    "semester_sgpa": "Semester-wise SGPA",
    "cgpa": "CGPA",
    "result_status": "Result Status",
}


def _ordinal_year_label(year_num: int) -> str:
    suffixes = {1: "1st Year", 2: "2nd Year", 3: "3rd Year"}
    return suffixes.get(year_num, f"{year_num}th Year")


class ExportService:
    def validate_fields(self, fields: List[str]) -> List[str]:
        cleaned = [f.strip() for f in fields if f.strip()]
        invalid = [f for f in cleaned if f not in EXPORT_COLUMN_LABELS]
        if invalid:
            raise AppException(
                f"Invalid export column(s): {', '.join(invalid)}",
                status_code=400,
                code="INVALID_EXPORT_FIELDS",
            )
        if not cleaned:
            return ["enrollment_number", "full_name", "department", "programme"]
        # Preserve caller order while deduplicating
        seen = set()
        result: List[str] = []
        for f in cleaned:
            if f not in seen:
                seen.add(f)
                result.append(f)
        return result

    def compute_study_year(
        self,
        student: Dict[str, Any],
        programme: Optional[Dict[str, Any]],
        current_session_start_year: int,
        manual_override: bool = False,
    ) -> int:
        duration = int(programme.get("duration_years", 4)) if programme else 4
        if manual_override and student.get("current_academic_year"):
            return max(1, min(duration, int(student["current_academic_year"])))

        adm_year = student.get("admission_year")
        if adm_year is not None:
            computed = (current_session_start_year - int(adm_year)) + 1
            return max(1, min(duration, computed))
        return max(1, min(duration, int(student.get("current_academic_year") or 1)))

    async def query_students_for_export(
        self,
        db: Any,
        *,
        department_code: Optional[str] = None,
        programme_code: Optional[str] = None,
        admission_year: Optional[int] = None,
        current_semester: Optional[int] = None,
        section_name: Optional[str] = None,
        academic_session: Optional[str] = None,
        student_status: Optional[str] = None,
        result_status: Optional[str] = None,
        study_year: Optional[int] = None,
        manual_year_override: bool = False,
        fields: Optional[List[str]] = None,
        page: int = 1,
        page_size: int = 50,
    ) -> Tuple[List[str], List[Dict[str, Any]], int]:
        selected_fields = self.validate_fields(fields or list(EXPORT_COLUMN_LABELS.keys())[:6])

        query: Dict[str, Any] = {}
        if department_code:
            query["department_code"] = department_code.strip().upper()
        if programme_code:
            query["programme_code"] = programme_code.strip().upper()
        if admission_year is not None:
            query["admission_year"] = int(admission_year)
        if current_semester is not None:
            query["current_semester"] = int(current_semester)
        if section_name:
            query["section_name"] = section_name.strip().upper()
        if academic_session:
            query["academic_session"] = academic_session.strip()
        if student_status:
            st_val = student_status.strip()
            query["$or"] = [
                {"approval_status": st_val},
                {"application_status": st_val},
            ]

        students = await db["students"].find(query).sort("enrollment_number", 1).to_list(length=5000)

        progs = await db["programmes"].find({}).to_list(length=200)
        prog_map = {p["code"]: p for p in progs}
        depts = await db["departments"].find({}).to_list(length=100)
        dept_map = {d["code"]: d for d in depts}

        current_session = await db["academic_sessions"].find_one({"is_current": True})
        if academic_session and "-" in academic_session:
            try:
                session_start_year = int(academic_session.split("-")[0])
            except ValueError:
                session_start_year = int(current_session["start_year"]) if current_session else utc_now().year
        else:
            session_start_year = int(current_session["start_year"]) if current_session else utc_now().year

        filtered_rows: List[Dict[str, Any]] = []
        for s in students:
            prog = prog_map.get(s.get("programme_code", ""))
            dept = dept_map.get(s.get("department_code", ""))

            calc_year = self.compute_study_year(s, prog, session_start_year, manual_override=manual_year_override)
            if study_year is not None and calc_year != int(study_year):
                continue

            semesters = await db["semester_results"].find({"student_id": s["_id"]}).sort("semester_number", 1).to_list(length=16)
            latest_sem = semesters[-1] if semesters else None
            latest_result_status = latest_sem.get("result_status", "N/A") if latest_sem else "N/A"
            if result_status:
                target_res = result_status.strip().lower()
                if not any((sem.get("result_status") or "").lower() == target_res for sem in semesters):
                    continue

            p_info = s.get("personal_info") or {}
            a_info = s.get("admission_info") or {}
            tenth = s.get("tenth_info") or {}
            twelfth = s.get("twelfth_info") or {}

            sgpa_summary = ", ".join(f"S{sem.get('semester_number')}:{sem.get('sgpa')}" for sem in semesters) or "N/A"
            cgpa_val = str(latest_sem.get("cgpa")) if latest_sem and latest_sem.get("cgpa") is not None else "N/A"
            tenth_val = (
                f"{tenth.get('obtained_marks')}/{tenth.get('total_marks')} ({tenth.get('percentage')}%)"
                if tenth
                else "N/A"
            )
            twelfth_val = (
                f"{twelfth.get('obtained_marks')}/{twelfth.get('total_marks')} ({twelfth.get('percentage')}%)"
                if twelfth
                else "N/A"
            )
            full_record = {
                "full_name": s.get("full_name", ""),
                "father_name": p_info.get("father_name", ""),
                "mother_name": p_info.get("mother_name", ""),
                "enrollment_number": s.get("enrollment_number", ""),
                "email": s.get("email", ""),
                "mobile_number": p_info.get("mobile_number", ""),
                "department": f"{dept.get('name')} ({s.get('department_code')})" if dept else s.get("department_code", ""),
                "programme": prog.get("name") if prog else s.get("programme_code", ""),
                "admission_year": s.get("admission_year", ""),
                "study_year": _ordinal_year_label(calc_year),
                "current_semester": s.get("current_semester", ""),
                "section": s.get("section_name", ""),
                "date_of_birth": p_info.get("date_of_birth", ""),
                "address": p_info.get("permanent_address") or p_info.get("current_address", ""),
                "category": a_info.get("admission_category", ""),
                "tenth_marks": tenth_val,
                "twelfth_marks": twelfth_val,
                "semester_sgpa": sgpa_summary,
                "cgpa": cgpa_val,
                "result_status": latest_result_status,
            }

            filtered_rows.append({f: full_record[f] for f in selected_fields})

        total = len(filtered_rows)
        skip = (page - 1) * page_size
        paged_rows = filtered_rows[skip : skip + page_size]
        return selected_fields, paged_rows if page_size < 500 else filtered_rows, total

    def generate_csv_bytes(self, fields: List[str], rows: List[Dict[str, Any]]) -> bytes:
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([EXPORT_COLUMN_LABELS[f] for f in fields])
        for row in rows:
            writer.writerow([row.get(f, "") for f in fields])
        return buf.getvalue().encode("utf-8-sig")

    def generate_xlsx_bytes(self, fields: List[str], rows: List[Dict[str, Any]]) -> bytes:
        wb = Workbook()
        ws = wb.active
        ws.title = "MCAET Students Report"

        header_fill = PatternFill(start_color="123B66", end_color="123B66", fill_type="solid")
        header_font = Font(color="FFFFFF", bold=True)

        headers = [EXPORT_COLUMN_LABELS[f] for f in fields]
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font

        for row in rows:
            ws.append([row.get(f, "") for f in fields])

        for col_idx, f in enumerate(fields, start=1):
            col_letter = ws.cell(row=1, column=col_idx).column_letter
            max_len = max([len(EXPORT_COLUMN_LABELS[f])] + [len(str(r.get(f, ""))) for r in rows])
            ws.column_dimensions[col_letter].width = min(42, max(14, max_len + 3))

        out = io.BytesIO()
        wb.save(out)
        return out.getvalue()

    def generate_pdf_bytes(self, fields: List[str], rows: List[Dict[str, Any]]) -> bytes:
        pdf = FPDF(orientation="L", unit="mm", format="A4")
        pdf.set_auto_page_break(auto=True, margin=12)
        pdf.add_page()

        pdf.set_font("Helvetica", "B", 13)
        pdf.cell(0, 8, "MCAET Student Academic Report", ln=True)
        pdf.set_font("Helvetica", "", 9)
        pdf.cell(0, 6, f"Mahamaya College of Agricultural Engineering & Technology | Total Records: {len(rows)}", ln=True)
        pdf.ln(3)

        usable_w = 273.0
        col_w = usable_w / max(1, len(fields))

        pdf.set_fill_color(18, 59, 102)
        pdf.set_text_color(255, 255, 255)
        pdf.set_font("Helvetica", "B", 8)
        for f in fields:
            label = EXPORT_COLUMN_LABELS[f][:22]
            pdf.cell(col_w, 7, label, border=1, fill=True)
        pdf.ln()

        pdf.set_text_color(23, 43, 69)
        pdf.set_font("Helvetica", "", 7.5)
        for row in rows:
            for f in fields:
                text = str(row.get(f, "")).encode("latin-1", "replace").decode("latin-1")
                pdf.cell(col_w, 6.5, text[:26], border=1)
            pdf.ln()

        return bytes(pdf.output())

    async def log_export(self, db: Any, admin_user: Dict[str, Any], fmt: str, count: int, fields: List[str]) -> None:
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="report_exported",
            resource_type="student_report",
            details={"format": fmt, "count": count, "fields": fields},
        )


export_service = ExportService()
