import io

import openpyxl
import pytest


@pytest.mark.asyncio
async def test_admin_creation_faculty_resubmission_and_registration_approvals(test_ctx):
    client = test_ctx["client"]
    mail = test_ctx["mail"]

    # 1. Admin logs in & creates an additional Admin account
    r_admin = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@mcaet.test.edu.in", "password": "AdminStrong!123"},
    )
    assert r_admin.status_code == 200
    admin_headers = {"Authorization": f"Bearer {r_admin.json()['data']['access_token']}"}

    r_create_admin = await client.post(
        "/api/v1/admin/admins",
        headers=admin_headers,
        json={"full_name": "Dean Academic MCAET", "email": "dean@mcaet.edu.in", "password": "DeanStrong!123"},
    )
    assert r_create_admin.status_code == 201, r_create_admin.text

    r_dean_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "dean@mcaet.edu.in", "password": "DeanStrong!123"},
    )
    assert r_dean_login.status_code == 200
    dean_headers = {"Authorization": f"Bearer {r_dean_login.json()['data']['access_token']}"}

    # 2. Faculty registration -> email verification -> rejection -> resubmission -> approval -> assignment
    r_prof = await client.post(
        "/api/v1/auth/register/professor",
        json={
            "full_name": "Dr. Amitabh Mishra",
            "official_email": "amitabh@mcaet.edu.in",
            "password": "ProfStrong!1",
            "confirm_password": "ProfStrong!1",
            "employee_id": "EMP-CSE-09",
            "designation": "Assistant Professor",
            "department_code": "CSE",
            "mobile_number": "9876543219",
            "authorization_details": "Draft order number",
        },
    )
    assert r_prof.status_code == 201
    prof_id = r_prof.json()["data"]["professor_id"]

    otp = mail.extract_latest_otp("amitabh@mcaet.edu.in")
    r_ver = await client.post("/api/v1/auth/verify-email", json={"email": "amitabh@mcaet.edu.in", "otp": otp})
    assert r_ver.status_code == 200

    # Blocked before approval (status: pending_approval / PENDING_ADMIN_APPROVAL)
    r_early = await client.post("/api/v1/auth/login", json={"email": "amitabh@mcaet.edu.in", "password": "ProfStrong!1"})
    assert r_early.status_code == 403

    # Admin rejects with reason
    r_rej = await client.post(
        f"/api/v1/admin/professors/{prof_id}/decision",
        headers=dean_headers,
        json={"decision": "rejected", "remarks": "Please include signed Office Order number"},
    )
    assert r_rej.status_code == 200

    # Professor still blocked on login
    r_rej_login = await client.post("/api/v1/auth/login", json={"email": "amitabh@mcaet.edu.in", "password": "ProfStrong!1"})
    assert r_rej_login.status_code == 403

    # Professor resubmits corrected details
    r_resub = await client.post(
        "/api/v1/auth/register/professor/resubmit",
        json={
            "official_email": "amitabh@mcaet.edu.in",
            "password": "ProfStrong!1",
            "full_name": "Dr. Amitabh Mishra",
            "designation": "Associate Professor",
            "department_code": "CSE",
            "mobile_number": "9876543219",
            "authorization_details": "Office Order No. MCAET/EST/2026/114",
        },
    )
    assert r_resub.status_code == 200, r_resub.text
    assert r_resub.json()["data"]["approval_status"] == "pending"

    # Admin approves resubmission & assigns department/section/designation/responsibilities
    r_app = await client.post(
        f"/api/v1/admin/professors/{prof_id}/decision",
        headers=dean_headers,
        json={"decision": "approved", "remarks": "Office order verified"},
    )
    assert r_app.status_code == 200

    r_assign = await client.post(
        "/api/v1/admin/professor-assignments",
        headers=dean_headers,
        json={
            "professor_id": prof_id,
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "academic_year": 1,
            "section_name": "A",
            "designation": "Class Advisor (CSE Year 1)",
            "responsibilities": "Student onboarding, registration approval, and semester marksheet verification",
        },
    )
    assert r_assign.status_code == 201
    assert r_assign.json()["data"]["responsibilities"].startswith("Student onboarding")

    # Dashboard metrics present
    r_dash = await client.get("/api/v1/admin/dashboard", headers=dean_headers)
    assert r_dash.status_code == 200
    assert r_dash.json()["data"]["counts"]["total_faculty"] >= 1
    assert r_dash.json()["data"]["counts"]["total_departments"] >= 1

    # Non-admin cannot create Admin accounts
    r_prof_login = await client.post("/api/v1/auth/login", json={"email": "amitabh@mcaet.edu.in", "password": "ProfStrong!1"})
    assert r_prof_login.status_code == 200
    prof_headers = {"Authorization": f"Bearer {r_prof_login.json()['data']['access_token']}"}
    r_forbidden_admin = await client.post(
        "/api/v1/admin/admins",
        headers=prof_headers,
        json={"full_name": "Hacker", "email": "hack@mcaet.edu.in", "password": "HackStrong!123"},
    )
    assert r_forbidden_admin.status_code == 403


@pytest.mark.asyncio
async def test_semester_progression_mandatory_marksheets_other_docs_and_custom_export(test_ctx):
    client = test_ctx["client"]
    mail = test_ctx["mail"]

    # Admin logs in and sets 2026-27 as active session so 2024 admission -> 3rd Year (2026 - 2024 + 1 = 3)
    r_admin = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@mcaet.test.edu.in", "password": "AdminStrong!123"},
    )
    admin_headers = {"Authorization": f"Bearer {r_admin.json()['data']['access_token']}"}
    await client.put(
        "/api/v1/admin/sessions",
        headers=admin_headers,
        json={"name": "2026-27", "start_year": 2026, "end_year": 2027, "is_current": True, "is_active": True},
    )

    # Register two students: 2024 batch (3rd Year, Sem 5) and 2026 batch (1st Year, Sem 1)
    s3_reg = await client.post(
        "/api/v1/auth/register/student",
        json={
            "full_name": "Sakshi Tiwari",
            "email": "sakshi.3yr@mcaet.in",
            "password": "SakshiStrong!1",
            "confirm_password": "SakshiStrong!1",
            "enrollment_number": "MCAET24CSE05",
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "admission_year": 2024,
            "current_semester": 2,
            "section_name": "B",
        },
    )
    assert s3_reg.status_code == 201
    s3_id = s3_reg.json()["data"]["student_id"]
    await client.post("/api/v1/auth/verify-email", json={"email": "sakshi.3yr@mcaet.in", "otp": mail.extract_latest_otp("sakshi.3yr@mcaet.in")})

    # Student blocked from protected API before admin approval
    r_unapproved_login = await client.post("/api/v1/auth/login", json={"email": "sakshi.3yr@mcaet.in", "password": "SakshiStrong!1"})
    assert r_unapproved_login.status_code == 403

    # Admin approves student registration
    r_app_s3 = await client.post(
        f"/api/v1/admin/students/{s3_id}/registration-decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "Approved admission record"},
    )
    assert r_app_s3.status_code == 200

    r_s3_login = await client.post("/api/v1/auth/login", json={"email": "sakshi.3yr@mcaet.in", "password": "SakshiStrong!1"})
    assert r_s3_login.status_code == 200
    s3_headers = {"Authorization": f"Bearer {r_s3_login.json()['data']['access_token']}"}

    # Second student (1st year, different department AE)
    s1_reg = await client.post(
        "/api/v1/auth/register/student",
        json={
            "full_name": "Devansh Yadav",
            "email": "devansh@mcaet.in",
            "password": "DevStrong!1",
            "confirm_password": "DevStrong!1",
            "enrollment_number": "MCAET26AE11",
            "department_code": "AE",
            "programme_code": "BTECH_AE",
            "admission_year": 2026,
            "current_semester": 1,
            "section_name": "A",
        },
    )
    assert s1_reg.status_code == 201, s1_reg.text
    s1_id = s1_reg.json()["data"]["student_id"]
    await client.post("/api/v1/auth/verify-email", json={"email": "devansh@mcaet.in", "otp": mail.extract_latest_otp("devansh@mcaet.in")})
    await client.post(
        f"/api/v1/admin/students/{s1_id}/registration-decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "OK"},
    )

    # 3. Semester advance (+1) & invalid jump guard (2 -> 5 rejected)
    r_adv = await client.post(
        "/api/v1/students/me/semester/advance",
        headers=s3_headers,
        json={"remarks": "Completed Semester 2"},
    )
    assert r_adv.status_code == 200, r_adv.text
    assert r_adv.json()["data"]["student"]["current_semester"] == 3

    r_jump = await client.patch(
        "/api/v1/students/me/semester",
        headers=s3_headers,
        json={"new_semester": 6, "academic_session": "2026-27", "reason": "Try jump"},
    )
    assert r_jump.status_code == 400
    assert r_jump.json()["error"]["code"] == "INVALID_SEMESTER_JUMP"

    r_edit_ok = await client.patch(
        "/api/v1/students/me/semester",
        headers=s3_headers,
        json={"new_semester": 4, "academic_session": "2026-27", "reason": "Promoted to Sem 4"},
    )
    assert r_edit_ok.status_code == 200
    assert r_edit_ok.json()["data"]["student"]["current_semester"] == 4

    r_hist = await client.get("/api/v1/students/me/semester-history", headers=s3_headers)
    assert r_hist.status_code == 200
    assert len(r_hist.json()["data"]) >= 2

    # 4. Mandatory Marksheet Upload for each Semester Result (cannot submit without marksheet)
    r_no_doc = await client.post(
        "/api/v1/academic/semesters",
        headers=s3_headers,
        json={
            "semester_number": 1,
            "academic_session": "2024-25",
            "examination_type": "Regular",
            "result_declaration_date": "2025-01-15",
            "sgpa": 8.1,
            "cgpa": 8.1,
            "result_status": "Pass",
            "subjects": [
                {"subject_name": "Engineering Mathematics I", "subject_code": "CSE-101", "credits": 4, "max_marks": 100, "obtained_marks": 82, "grade": "A"}
            ],
        },
    )
    assert r_no_doc.status_code == 422

    valid_pdf = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"
    m1 = await client.post(
        "/api/v1/documents/upload",
        headers=s3_headers,
        data={"document_type": "semester_marksheet"},
        files={"file": ("sem1_marksheet.pdf", valid_pdf, "application/pdf")},
    )
    m2 = await client.post(
        "/api/v1/documents/upload",
        headers=s3_headers,
        data={"document_type": "semester_marksheet"},
        files={"file": ("sem2_marksheet.pdf", valid_pdf, "application/pdf")},
    )
    assert m1.status_code == 201 and m2.status_code == 201

    r_sem1 = await client.post(
        "/api/v1/academic/semesters",
        headers=s3_headers,
        json={
            "semester_number": 1,
            "academic_session": "2024-25",
            "examination_type": "Regular",
            "result_declaration_date": "2025-01-15",
            "sgpa": 8.1,
            "cgpa": 8.1,
            "result_status": "Pass",
            "marksheet_doc_id": m1.json()["data"]["id"],
            "subjects": [
                {"subject_name": "Engineering Mathematics I", "subject_code": "CSE-101", "credits": 4, "max_marks": 100, "obtained_marks": 82, "grade": "A"}
            ],
        },
    )
    r_sem2 = await client.post(
        "/api/v1/academic/semesters",
        headers=s3_headers,
        json={
            "semester_number": 2,
            "academic_session": "2024-25",
            "examination_type": "Regular",
            "result_declaration_date": "2025-06-20",
            "sgpa": 7.8,
            "cgpa": 7.95,
            "result_status": "Back",
            "marksheet_doc_id": m2.json()["data"]["id"],
            "subjects": [
                {"subject_name": "Data Structures", "subject_code": "CSE-201", "credits": 4, "max_marks": 100, "obtained_marks": 76, "grade": "B+"}
            ],
        },
    )
    assert r_sem1.status_code == 201 and r_sem2.status_code == 201
    assert r_sem1.json()["data"]["semester_number"] == 1
    assert r_sem2.json()["data"]["result_status"] == "Back"

    # 5. Custom "Other Institutional Document" requires document_title + Admin document review
    r_other_bad = await client.post(
        "/api/v1/documents/upload",
        headers=s3_headers,
        data={"document_type": "other", "document_category": "Income Certificate"},
        files={"file": ("income_cert.pdf", valid_pdf, "application/pdf")},
    )
    assert r_other_bad.status_code == 400

    r_other_ok = await client.post(
        "/api/v1/documents/upload",
        headers=s3_headers,
        data={
            "document_type": "other",
            "document_title": "Income Certificate 2026-27",
            "document_category": "Scholarship / Fee Waiver",
            "document_description": "UP Tehsildar issued income certificate for scholarship verification",
            "upload_date": "2026-12-08",
        },
        files={"file": ("income_cert.pdf", valid_pdf, "application/pdf")},
    )
    assert r_other_ok.status_code == 201, r_other_ok.text
    other_doc_id = r_other_ok.json()["data"]["id"]
    assert r_other_ok.json()["data"]["document_title"] == "Income Certificate 2026-27"

    # Admin lists & verifies the custom document
    r_admin_docs = await client.get("/api/v1/admin/documents?document_type=other", headers=admin_headers)
    assert r_admin_docs.status_code == 200
    assert any(d["id"] == other_doc_id for d in r_admin_docs.json()["data"]["items"])

    r_ver_doc = await client.post(
        f"/api/v1/admin/documents/{other_doc_id}/verify",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "Verified QR certificate"},
    )
    assert r_ver_doc.status_code == 200
    assert r_ver_doc.json()["data"]["verification_status"] == "approved"

    # 6. Custom Student Filtering + Study Year (3rd Year = 2024 batch) + Selective Columns XLSX/CSV/PDF Export
    selected_fields = ["enrollment_number", "full_name", "department", "study_year", "cgpa"]

    r_preview = await client.post(
        "/api/v1/reports/students/export",
        headers=admin_headers,
        json={
            "department_code": "CSE",
            "study_year": 3,
            "fields": selected_fields,
            "format": "preview",
        },
    )
    assert r_preview.status_code == 200, r_preview.text
    preview_data = r_preview.json()["data"]
    assert preview_data["total"] == 1
    row = preview_data["rows"][0]
    assert set(row.keys()) == set(selected_fields)
    assert row["enrollment_number"] == "MCAET24CSE05"
    assert row["study_year"] == "3rd Year"

    r_xlsx = await client.post(
        "/api/v1/reports/students/export",
        headers=admin_headers,
        json={"department_code": "CSE", "study_year": 3, "fields": selected_fields, "format": "xlsx"},
    )
    assert r_xlsx.status_code == 200
    wb = openpyxl.load_workbook(io.BytesIO(r_xlsx.content))
    ws = wb.active
    headers_row = [cell.value for cell in ws[1]]
    assert headers_row == ["Enrollment Number", "Full Name", "Department", "Study Year", "CGPA"]
    assert ws.max_row == 2
    assert ws.cell(row=2, column=1).value == "MCAET24CSE05"

    r_csv = await client.post(
        "/api/v1/reports/students/export",
        headers=admin_headers,
        json={"department_code": "CSE", "study_year": 3, "fields": selected_fields, "format": "csv"},
    )
    assert r_csv.status_code == 200
    assert "MCAET24CSE05" in r_csv.text
    assert "MCAET26AE11" not in r_csv.text

    r_pdf = await client.post(
        "/api/v1/reports/students/export",
        headers=admin_headers,
        json={"department_code": "CSE", "study_year": 3, "fields": selected_fields, "format": "pdf"},
    )
    assert r_pdf.status_code == 200
    assert r_pdf.content.startswith(b"%PDF")
