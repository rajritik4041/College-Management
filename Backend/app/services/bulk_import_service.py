import csv
import io
import secrets
from typing import Any, Dict, List, Tuple

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill

from app.core.exceptions import AppException
from app.core.security import hash_password, utc_now
from app.models.enums import AccountApprovalStatus, ApplicationStatus, UserAccountStatus, UserRole
from app.schemas.support_erp import BulkImportCommitSchema
from app.services.audit_service import log_audit_event
from app.utils.mongo import serialize_list

TEMPLATE_COLUMNS = [
    "full_name",
    "email",
    "enrollment_number",
    "department_code",
    "programme_code",
    "admission_year",
    "current_semester",
    "section_name",
    "academic_session",
    "mobile_number",
]

REQUIRED_COLUMNS = [
    "full_name",
    "email",
    "enrollment_number",
    "department_code",
    "programme_code",
    "admission_year",
    "current_semester",
    "section_name",
]


def _parse_rows_from_file(filename: str, data: bytes) -> List[Dict[str, Any]]:
    lower = (filename or "").lower()
    if lower.endswith(".xlsx"):
        try:
            wb = load_workbook(io.BytesIO(data), data_only=True)
            ws = wb.active
            rows_iter = ws.iter_rows(values_only=True)
            header_raw = next(rows_iter, None)
            if not header_raw:
                raise AppException("Uploaded Excel file is empty", status_code=400, code="EMPTY_IMPORT_FILE")
            headers = [str(h or "").strip().lower() for h in header_raw]
            parsed: List[Dict[str, Any]] = []
            for idx, vals in enumerate(rows_iter, start=2):
                if all(v is None or str(v).strip() == "" for v in vals):
                    continue
                row_dict = {headers[i]: ("" if i >= len(vals) or vals[i] is None else str(vals[i]).strip()) for i in range(len(headers)) if headers[i]}
                row_dict["_row_number"] = idx
                parsed.append(row_dict)
            return parsed
        except AppException:
            raise
        except Exception as exc:
            raise AppException(f"Unable to parse Excel file: {exc}", status_code=400, code="INVALID_EXCEL_FILE") from exc

    # CSV fallback
    try:
        text = data.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text))
        if not reader.fieldnames:
            raise AppException("Uploaded CSV file has no headers", status_code=400, code="EMPTY_IMPORT_FILE")
        parsed = []
        for idx, raw_row in enumerate(reader, start=2):
            cleaned = {str(k or "").strip().lower(): ("" if v is None else str(v).strip()) for k, v in raw_row.items() if k}
            if all(v == "" for v in cleaned.values()):
                continue
            cleaned["_row_number"] = idx
            parsed.append(cleaned)
        return parsed
    except AppException:
        raise
    except Exception as exc:
        raise AppException(f"Unable to parse CSV file: {exc}", status_code=400, code="INVALID_CSV_FILE") from exc


class BulkImportService:
    def generate_template_xlsx(self) -> bytes:
        wb = Workbook()
        ws = wb.active
        ws.title = "Student Import Template"
        fill = PatternFill(start_color="123B66", end_color="123B66", fill_type="solid")
        font = Font(color="FFFFFF", bold=True)
        for col_idx, col in enumerate(TEMPLATE_COLUMNS, start=1):
            c = ws.cell(row=1, column=col_idx, value=col)
            c.fill = fill
            c.font = font
            ws.column_dimensions[c.column_letter].width = 22
        sample = ["Ananya Verma", "ananya.import@mcaet.in", "MCAET26CSE88", "CSE", "BTECH_CSE", 2026, 1, "A", "2026-27", "9876543210"]
        for col_idx, val in enumerate(sample, start=1):
            ws.cell(row=2, column=col_idx, value=val)
        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()

    def generate_template_csv(self) -> bytes:
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(TEMPLATE_COLUMNS)
        w.writerow(["Ananya Verma", "ananya.import@mcaet.in", "MCAET26CSE88", "CSE", "BTECH_CSE", "2026", "1", "A", "2026-27", "9876543210"])
        return buf.getvalue().encode("utf-8-sig")

    async def validate_rows(
        self,
        db: Any,
        raw_rows: List[Dict[str, Any]],
    ) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        depts = {d["code"]: d for d in await db["departments"].find({}).to_list(length=200)}
        progs = {p["code"]: p for p in await db["programmes"].find({}).to_list(length=200)}
        existing_emails = {u["email"].lower() for u in await db["users"].find({}, {"email": 1}).to_list(length=20000) if u.get("email")}
        existing_enrollments = {
            s["enrollment_number"].upper()
            for s in await db["students"].find({}, {"enrollment_number": 1}).to_list(length=20000)
            if s.get("enrollment_number")
        }

        seen_emails = set()
        seen_enrs = set()
        valid_rows: List[Dict[str, Any]] = []
        invalid_rows: List[Dict[str, Any]] = []

        for idx, row in enumerate(raw_rows, start=1):
            row_num = row.get("_row_number", idx + 1)
            errors: List[str] = []

            for req in REQUIRED_COLUMNS:
                if not str(row.get(req, "")).strip():
                    errors.append(f"Missing required field '{req}'")

            email = str(row.get("email", "")).strip().lower()
            enr = str(row.get("enrollment_number", "")).strip().upper()
            dept_code = str(row.get("department_code", "")).strip().upper()
            prog_code = str(row.get("programme_code", "")).strip().upper()
            sec = str(row.get("section_name", "A")).strip().upper() or "A"

            if email:
                if "@" not in email or "." not in email.split("@")[-1]:
                    errors.append("Invalid email format")
                elif email in existing_emails:
                    errors.append(f"Duplicate email in database: {email}")
                elif email in seen_emails:
                    errors.append(f"Duplicate email inside uploaded file: {email}")

            if enr:
                if enr in existing_enrollments:
                    errors.append(f"Duplicate enrollment number in database: {enr}")
                elif enr in seen_enrs:
                    errors.append(f"Duplicate enrollment number inside uploaded file: {enr}")

            if dept_code and dept_code not in depts:
                errors.append(f"Unknown department_code '{dept_code}'")
            if prog_code and prog_code not in progs:
                errors.append(f"Unknown programme_code '{prog_code}'")
            elif prog_code and dept_code and progs[prog_code].get("department_code") != dept_code:
                errors.append(f"Programme '{prog_code}' does not belong to department '{dept_code}'")

            adm_year = None
            sem_num = None
            try:
                adm_year = int(str(row.get("admission_year", "")).strip())
                if not (2000 <= adm_year <= 2035):
                    errors.append("admission_year must be between 2000 and 2035")
            except ValueError:
                if row.get("admission_year"):
                    errors.append("admission_year must be a valid integer")

            try:
                sem_num = int(str(row.get("current_semester", "")).strip())
                max_sem = progs[prog_code].get("total_semesters", 8) if prog_code in progs else 8
                if progs.get(prog_code, {}).get("level") == "PHD":
                    if sem_num != 0:
                        errors.append("PhD programmes require current_semester = 0")
                elif not (1 <= sem_num <= max(1, max_sem)):
                    errors.append(f"current_semester must be between 1 and {max_sem}")
            except ValueError:
                if row.get("current_semester"):
                    errors.append("current_semester must be a valid integer")

            if email:
                seen_emails.add(email)
            if enr:
                seen_enrs.add(enr)

            normalized = {
                "row_number": row_num,
                "full_name": str(row.get("full_name", "")).strip(),
                "email": email,
                "enrollment_number": enr,
                "department_code": dept_code,
                "programme_code": prog_code,
                "admission_year": adm_year,
                "current_semester": sem_num,
                "section_name": sec,
                "academic_session": str(row.get("academic_session", "")).strip() or "2026-27",
                "mobile_number": str(row.get("mobile_number", "")).strip(),
            }

            if errors:
                invalid_rows.append({**normalized, "errors": errors})
            else:
                valid_rows.append(normalized)

        return valid_rows, invalid_rows

    async def preview_file(self, db: Any, filename: str, data: bytes) -> Dict[str, Any]:
        raw_rows = _parse_rows_from_file(filename, data)
        valid_rows, invalid_rows = await self.validate_rows(db, raw_rows)
        return {
            "filename": filename,
            "total_rows": len(raw_rows),
            "valid_count": len(valid_rows),
            "invalid_count": len(invalid_rows),
            "valid_rows": valid_rows,
            "invalid_rows": invalid_rows,
        }

    def generate_error_csv(self, invalid_rows: List[Dict[str, Any]]) -> bytes:
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(["Row Number", "Full Name", "Email", "Enrollment Number", "Department", "Programme", "Errors"])
        for row in invalid_rows:
            errs = "; ".join(row.get("errors") or [])
            w.writerow(
                [
                    row.get("row_number", ""),
                    row.get("full_name", ""),
                    row.get("email", ""),
                    row.get("enrollment_number", ""),
                    row.get("department_code", ""),
                    row.get("programme_code", ""),
                    errs,
                ]
            )
        return buf.getvalue().encode("utf-8-sig")

    async def commit_import(
        self,
        db: Any,
        admin_user: Dict[str, Any],
        payload: BulkImportCommitSchema,
    ) -> Dict[str, Any]:
        # Re-validate every row server-side before writing!
        valid_rows, invalid_rows = await self.validate_rows(db, payload.rows)
        progs = {p["code"]: p for p in await db["programmes"].find({}).to_list(length=200)}
        now = utc_now()

        approval_status = AccountApprovalStatus.APPROVED.value if payload.auto_approve else AccountApprovalStatus.PENDING_ADMIN_APPROVAL.value
        user_status = UserAccountStatus.ACTIVE.value if payload.auto_approve else UserAccountStatus.PENDING_ADMIN_APPROVAL.value

        imported_count = 0
        for row in valid_rows:
            prog = progs[row["programme_code"]]
            temp_secret = secrets.token_urlsafe(12)
            user_doc = {
                "email": row["email"],
                "full_name": row["full_name"],
                "password_hash": hash_password(temp_secret),
                "role": UserRole.STUDENT.value,
                "status": user_status,
                "email_verified": True,
                "email_verified_at": now,
                "token_version": 1,
                "imported_via_bulk": True,
                "created_at": now,
                "updated_at": now,
            }
            u_res = await db["users"].insert_one(user_doc)
            user_id = u_res.inserted_id

            acad_year = 1
            if prog.get("level") != "PHD":
                acad_year = max(1, min(int(prog.get("duration_years", 4)), ((int(row["current_semester"]) + 1) // 2)))

            student_doc = {
                "user_id": user_id,
                "full_name": row["full_name"],
                "email": row["email"],
                "enrollment_number": row["enrollment_number"],
                "department_code": row["department_code"],
                "programme_code": row["programme_code"],
                "programme_level": prog["level"],
                "admission_year": int(row["admission_year"]),
                "academic_session": row["academic_session"],
                "current_academic_year": acad_year,
                "current_semester": int(row["current_semester"]),
                "section_name": row["section_name"],
                "approval_status": approval_status,
                "application_status": ApplicationStatus.PROFILE_INCOMPLETE.value,
                "personal_info": {
                    "full_name": row["full_name"],
                    "email": row["email"],
                    "mobile_number": row.get("mobile_number", ""),
                },
                "admission_info": {
                    "enrollment_number": row["enrollment_number"],
                    "department_code": row["department_code"],
                    "programme_code": row["programme_code"],
                    "admission_year": int(row["admission_year"]),
                    "academic_session": row["academic_session"],
                    "current_academic_year": acad_year,
                    "current_semester": int(row["current_semester"]),
                    "section_name": row["section_name"],
                },
                "tenth_info": None,
                "twelfth_info": None,
                "phd_profile": None,
                "verification_summary": {"personal": "pending", "academic": "pending", "documents": "pending"},
                "imported_via_bulk": True,
                "created_at": now,
                "updated_at": now,
            }
            await db["students"].insert_one(student_doc)
            imported_count += 1

        log_doc = {
            "filename": payload.csv_or_xlsx_filename,
            "imported_by_user_id": admin_user["_id"],
            "imported_by_email": admin_user.get("email", ""),
            "imported_by_name": admin_user.get("full_name", ""),
            "total_rows": len(payload.rows),
            "imported_count": imported_count,
            "invalid_count": len(invalid_rows),
            "auto_approved": bool(payload.auto_approve),
            "created_at": now,
        }
        await db["bulk_import_logs"].insert_one(log_doc)

        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="students_bulk_imported",
            resource_type="bulk_import",
            details={
                "filename": payload.csv_or_xlsx_filename,
                "imported_count": imported_count,
                "invalid_count": len(invalid_rows),
                "auto_approved": bool(payload.auto_approve),
            },
        )
        return {
            "imported_count": imported_count,
            "skipped_invalid_count": len(invalid_rows),
            "auto_approved": bool(payload.auto_approve),
            "invalid_rows": invalid_rows,
        }

    async def list_import_history(self, db: Any, limit: int = 40) -> List[Dict[str, Any]]:
        rows = await db["bulk_import_logs"].find({}).sort("created_at", -1).limit(limit).to_list(length=limit)
        return serialize_list(rows)


bulk_import_service = BulkImportService()
