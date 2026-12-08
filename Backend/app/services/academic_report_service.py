from typing import Any, Dict, List

from fpdf import FPDF
from fpdf.enums import XPos, YPos

from app.core.exceptions import AppException, NotFoundException
from app.services.audit_service import log_audit_event
from app.utils.mongo import serialize_doc, to_object_id

DISCLAIMER_TEXT = (
    "PORTAL-GENERATED ACADEMIC SUMMARY - NOT AN OFFICIAL UNIVERSITY-ISSUED MARKSHEET"
)


def _pdf_safe(text: Any) -> str:
    return str(text or "").replace("\u2014", "-").replace("\u2013", "-").encode("latin1", "replace").decode("latin1")


class AcademicReportService:
    async def build_consolidated_report(self, db: Any, student_id: Any) -> Dict[str, Any]:
        soid = to_object_id(student_id)
        if soid is None:
            raise AppException("Invalid student ID", status_code=400, code="INVALID_STUDENT_ID")
        student = await db["students"].find_one({"_id": soid})
        if not student:
            raise NotFoundException("Student record not found")

        dept = await db["departments"].find_one({"code": student.get("department_code")})
        prog = await db["programmes"].find_one({"code": student.get("programme_code")})

        sems = await db["semester_results"].find({"student_id": soid}).sort("semester_number", 1).to_list(length=20)
        sem_blocks: List[Dict[str, Any]] = []
        total_credits = 0.0

        for sem in sems:
            subjects = await db["semester_subjects"].find({"semester_result_id": sem["_id"]}).to_list(length=50)
            for subj in subjects:
                total_credits += float(subj.get("credits") or 0)

            marksheet_ref = None
            if sem.get("marksheet_doc_id"):
                d_oid = to_object_id(sem["marksheet_doc_id"])
                mdoc = await db["documents"].find_one({"_id": d_oid}) if d_oid else None
                if mdoc:
                    marksheet_ref = {
                        "document_id": str(mdoc["_id"]),
                        "unique_file_id": mdoc.get("unique_file_id"),
                        "original_filename": mdoc.get("original_filename"),
                        "verification_status": mdoc.get("verification_status"),
                    }

            sem_blocks.append(
                {
                    **(serialize_doc(sem) or {}),
                    "subjects": [serialize_doc(s) for s in subjects],
                    "marksheet_reference": marksheet_ref,
                }
            )

        latest_cgpa = sems[-1].get("cgpa") if sems else None
        return {
            "disclaimer": DISCLAIMER_TEXT,
            "institution": "Mahamaya College of Agricultural Engineering & Technology (MCAET), Akbarpur, Ambedkar Nagar",
            "university": "Acharya Narendra Deva University of Agriculture & Technology (ANDUAT), Ayodhya",
            "student": {
                "id": str(student["_id"]),
                "full_name": student.get("full_name", ""),
                "enrollment_number": student.get("enrollment_number", ""),
                "department_code": student.get("department_code", ""),
                "department_name": dept.get("name") if dept else student.get("department_code", ""),
                "programme_code": student.get("programme_code", ""),
                "programme_name": prog.get("name") if prog else student.get("programme_code", ""),
                "admission_year": student.get("admission_year"),
                "current_semester": student.get("current_semester"),
                "section_name": student.get("section_name", ""),
            },
            "summary": {
                "semesters_recorded": len(sem_blocks),
                "total_credits": round(total_credits, 2),
                "latest_cgpa": latest_cgpa,
            },
            "semesters": sem_blocks,
        }

    def generate_consolidated_pdf_bytes(self, report: Dict[str, Any]) -> bytes:
        pdf = FPDF(orientation="P", unit="mm", format="A4")
        pdf.set_auto_page_break(auto=True, margin=14)
        pdf.add_page()

        # Header
        pdf.set_fill_color(18, 59, 102)
        pdf.rect(10, 10, 190, 22, style="F")
        pdf.set_xy(14, 13)
        pdf.set_text_color(255, 255, 255)
        pdf.set_font("Helvetica", style="B", size=12)
        pdf.cell(182, 6, "MCAET CONSOLIDATED ACADEMIC SUMMARY", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_x(14)
        pdf.set_font("Helvetica", size=9)
        pdf.cell(182, 5, _pdf_safe(report["institution"]), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_x(14)
        pdf.cell(182, 5, _pdf_safe(report["university"]), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

        # Prominent Disclaimer Banner
        pdf.set_xy(10, 35)
        pdf.set_fill_color(254, 243, 199)
        pdf.set_text_color(146, 64, 14)
        pdf.set_font("Helvetica", style="B", size=8.5)
        pdf.cell(190, 7, _pdf_safe(report["disclaimer"]), border=1, align="C", fill=True, new_x=XPos.LMARGIN, new_y=YPos.NEXT)

        # Student Details
        st = report["student"]
        pdf.ln(3)
        pdf.set_text_color(23, 43, 69)
        pdf.set_font("Helvetica", style="B", size=10)
        pdf.cell(190, 6, _pdf_safe(f"Student: {st['full_name']}   |   Enrollment: {st['enrollment_number']}"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_font("Helvetica", size=9.5)
        pdf.cell(
            190,
            6,
            _pdf_safe(f"Department: {st['department_name']} ({st['department_code']})   |   Programme: {st['programme_name']}"),
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
        )
        pdf.cell(
            190,
            6,
            _pdf_safe(f"Admission Year: {st['admission_year']}   |   Current Semester: {st['current_semester']}   |   Section: {st['section_name']}   |   Latest CGPA: {report['summary'].get('latest_cgpa') or 'N/A'}"),
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
        )
        pdf.ln(3)

        if not report["semesters"]:
            pdf.set_font("Helvetica", style="I", size=10)
            pdf.cell(190, 8, "No semester results submitted yet.", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

        for sem in report["semesters"]:
            pdf.set_fill_color(235, 241, 248)
            pdf.set_font("Helvetica", style="B", size=9.5)
            pdf.cell(
                190,
                7,
                _pdf_safe(f"Semester {sem['semester_number']} ({sem['academic_session']})  |  SGPA: {sem['sgpa']}  |  CGPA: {sem['cgpa']}  |  Status: {sem['result_status']}"),
                border=1,
                fill=True,
                new_x=XPos.LMARGIN,
                new_y=YPos.NEXT,
            )
            mref = sem.get("marksheet_reference")
            ref_txt = (
                f"{mref.get('original_filename')} (Ref ID: {mref.get('unique_file_id')}, Status: {mref.get('verification_status')})"
                if mref
                else f"Document ID: {sem.get('marksheet_doc_id') or 'N/A'}"
            )
            pdf.set_font("Helvetica", size=8)
            pdf.cell(190, 5, _pdf_safe(f"Marksheet Reference: {ref_txt}"), border="LR", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

            # Subject headers
            pdf.set_font("Helvetica", style="B", size=8)
            col_w = [26, 84, 18, 20, 22, 20]
            headers = ["Code", "Subject Name", "Credits", "Max", "Obtained", "Grade"]
            for i, h in enumerate(headers):
                pdf.cell(col_w[i], 6, h, border=1, align="C" if i > 1 else "L")
            pdf.ln()

            pdf.set_font("Helvetica", size=8)
            for sub in sem.get("subjects") or []:
                vals = [
                    _pdf_safe(sub.get("subject_code", ""))[:12],
                    _pdf_safe(sub.get("subject_name", ""))[:44],
                    _pdf_safe(sub.get("credits", "")),
                    _pdf_safe(sub.get("max_marks", "")),
                    _pdf_safe(sub.get("obtained_marks", "")),
                    _pdf_safe(sub.get("grade", "")),
                ]
                for i, v in enumerate(vals):
                    pdf.cell(col_w[i], 5.5, v, border=1, align="C" if i > 1 else "L")
                pdf.ln()
            pdf.ln(3)

        pdf.set_font("Helvetica", style="I", size=8)
        pdf.set_text_color(100, 116, 139)
        pdf.cell(190, 6, _pdf_safe(DISCLAIMER_TEXT), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

        raw = pdf.output()
        return bytes(raw) if isinstance(raw, (bytes, bytearray)) else raw.encode("latin1")


academic_report_service = AcademicReportService()
