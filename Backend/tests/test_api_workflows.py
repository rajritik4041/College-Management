import pytest

from app.core.security import verify_password


@pytest.mark.asyncio
async def test_health_and_public_catalog(test_ctx):
    client = test_ctx["client"]

    health_res = await client.get("/health")
    assert health_res.status_code == 200
    assert health_res.json()["status"] == "healthy"
    assert health_res.json()["database"] == "connected"

    cat_res = await client.get("/api/v1/academic/catalog")
    assert cat_res.status_code == 200
    data = cat_res.json()["data"]
    assert data["institution"]["college_short_name"] == "MCAET"
    assert any(d["code"] == "FMPE" for d in data["departments"])
    assert any(p["code"] == "BTECH_AE" for p in data["programmes"])
    assert any(p["level"] == "PHD" for p in data["programmes"])


@pytest.mark.asyncio
async def test_student_registration_duplicates_email_verification_login_and_password_reset(test_ctx):
    client = test_ctx["client"]
    db = test_ctx["db"]
    mail = test_ctx["mail"]

    payload = {
        "full_name": "Ananya Verma",
        "email": "ananya@student.mcaet.in",
        "password": "StrongPass!1",
        "confirm_password": "StrongPass!1",
        "enrollment_number": "MCAET2026AE001",
        "department_code": "AE",
        "programme_code": "BTECH_AE",
        "admission_year": 2026,
        "current_semester": 3,
        "section_name": "A",
    }
    res = await client.post("/api/v1/auth/register/student", json=payload)
    assert res.status_code == 201, res.text
    assert res.json()["data"]["status"] == "email_verification_pending"

    # Argon2id password hashing verified in DB
    user_doc = await db["users"].find_one({"email": "ananya@student.mcaet.in"})
    assert user_doc["password_hash"].startswith("$argon2id$")
    assert verify_password("StrongPass!1", user_doc["password_hash"])
    assert user_doc["role"] == "student"

    # Duplicate email rejection
    dup_email = {**payload, "enrollment_number": "MCAET2026AE999"}
    r_dup_email = await client.post("/api/v1/auth/register/student", json=dup_email)
    assert r_dup_email.status_code == 409

    # Duplicate enrollment rejection
    dup_enr = {**payload, "email": "other@student.mcaet.in"}
    r_dup_enr = await client.post("/api/v1/auth/register/student", json=dup_enr)
    assert r_dup_enr.status_code == 409

    # Login blocked before email verification
    r_login_early = await client.post(
        "/api/v1/auth/login",
        json={"email": "ananya@student.mcaet.in", "password": "StrongPass!1"},
    )
    assert r_login_early.status_code == 403

    # Verify email using OTP sent via Resend service
    otp = mail.extract_latest_otp("ananya@student.mcaet.in")
    r_ver = await client.post(
        "/api/v1/auth/verify-email",
        json={"email": "ananya@student.mcaet.in", "otp": otp},
    )
    assert r_ver.status_code == 200
    assert r_ver.json()["data"]["verified"] is True

    # Student still blocked until Admin/Faculty approves registration
    r_login_pending = await client.post(
        "/api/v1/auth/login",
        json={"email": "ananya@student.mcaet.in", "password": "StrongPass!1"},
    )
    assert r_login_pending.status_code == 403

    # Admin logs in and approves student registration
    r_admin = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@mcaet.test.edu.in", "password": "AdminStrong!123"},
    )
    assert r_admin.status_code == 200
    admin_headers = {"Authorization": f"Bearer {r_admin.json()['data']['access_token']}"}
    student_id = res.json()["data"]["student_id"]
    r_approve = await client.post(
        f"/api/v1/admin/students/{student_id}/registration-decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "Student verified against admission register"},
    )
    assert r_approve.status_code == 200

    # Login succeeds after email verification and admin approval
    r_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "ananya@student.mcaet.in", "password": "StrongPass!1"},
    )
    assert r_login.status_code == 200
    tokens = r_login.json()["data"]
    assert tokens["user"]["application_status"] == "profile_incomplete"
    assert tokens["user"]["approval_status"] == "APPROVED"

    # Refresh token rotation + reuse detection
    r_ref = await client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert r_ref.status_code == 200
    rotated_refresh = r_ref.json()["data"]["refresh_token"]
    assert rotated_refresh != tokens["refresh_token"]

    # Replaying old refresh token revokes token family
    r_replay = await client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert r_replay.status_code == 401

    # Forgot & Reset password flow
    r_forgot = await client.post("/api/v1/auth/forgot-password", json={"email": "ananya@student.mcaet.in"})
    assert r_forgot.status_code == 200
    reset_otp = mail.extract_latest_otp("ananya@student.mcaet.in")

    r_reset = await client.post(
        "/api/v1/auth/reset-password",
        json={
            "email": "ananya@student.mcaet.in",
            "otp": reset_otp,
            "new_password": "NewStrongPass!2",
            "confirm_password": "NewStrongPass!2",
        },
    )
    assert r_reset.status_code == 200

    # Login with new password works
    r_login_new = await client.post(
        "/api/v1/auth/login",
        json={"email": "ananya@student.mcaet.in", "password": "NewStrongPass!2"},
    )
    assert r_login_new.status_code == 200


@pytest.mark.asyncio
async def test_full_end_to_end_verification_assignment_scoping_documents_and_audit(test_ctx):
    client = test_ctx["client"]
    db = test_ctx["db"]
    mail = test_ctx["mail"]

    # 1. Admin logs in (provisioned securely via env vars, never via signup)
    r_admin = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@mcaet.test.edu.in", "password": "AdminStrong!123"},
    )
    assert r_admin.status_code == 200
    admin_headers = {"Authorization": f"Bearer {r_admin.json()['data']['access_token']}"}

    # 2. Register Professor and verify email
    r_prof_reg = await client.post(
        "/api/v1/auth/register/professor",
        json={
            "full_name": "Dr. Faculty One",
            "official_email": "faculty1@mcaet.edu.in",
            "password": "ProfStrong!1",
            "confirm_password": "ProfStrong!1",
            "employee_id": "EMP-FMPE-01",
            "designation": "Assistant Professor",
            "department_code": "FMPE",
            "mobile_number": "9876543210",
            "authorization_details": "Department faculty verification officer",
        },
    )
    assert r_prof_reg.status_code == 201
    prof_id = r_prof_reg.json()["data"]["professor_id"]

    prof_otp = mail.extract_latest_otp("faculty1@mcaet.edu.in")
    await client.post("/api/v1/auth/verify-email", json={"email": "faculty1@mcaet.edu.in", "otp": prof_otp})

    # Professor cannot log in before Admin approval
    r_prof_early = await client.post(
        "/api/v1/auth/login",
        json={"email": "faculty1@mcaet.edu.in", "password": "ProfStrong!1"},
    )
    assert r_prof_early.status_code == 403

    # 3. Admin approves professor and assigns FMPE -> MTECH_FMPE -> Year 1 -> Section A
    r_approve_prof = await client.post(
        f"/api/v1/admin/professors/{prof_id}/decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "Verified faculty credentials"},
    )
    assert r_approve_prof.status_code == 200

    r_assign = await client.post(
        "/api/v1/admin/professor-assignments",
        headers=admin_headers,
        json={
            "professor_id": prof_id,
            "department_code": "FMPE",
            "programme_code": "MTECH_FMPE",
            "academic_year": 1,
            "section_name": "A",
        },
    )
    assert r_assign.status_code == 201

    # Professor logs in now
    r_prof_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "faculty1@mcaet.edu.in", "password": "ProfStrong!1"},
    )
    assert r_prof_login.status_code == 200
    prof_headers = {"Authorization": f"Bearer {r_prof_login.json()['data']['access_token']}"}

    # 4. Register Student 1 (inside professor scope: FMPE, MTECH_FMPE, sem 1 -> year 1, sec A)
    #    and Student 2 (outside professor scope: CSE, BTECH_CSE)
    s1_reg = await client.post(
        "/api/v1/auth/register/student",
        json={
            "full_name": "Rohan Kumar",
            "email": "rohan@mcaet.in",
            "password": "StudStrong!1",
            "confirm_password": "StudStrong!1",
            "enrollment_number": "MCAET26FMPE01",
            "department_code": "FMPE",
            "programme_code": "MTECH_FMPE",
            "admission_year": 2026,
            "current_semester": 1,
            "section_name": "A",
        },
    )
    s1_id = s1_reg.json()["data"]["student_id"]
    await client.post("/api/v1/auth/verify-email", json={"email": "rohan@mcaet.in", "otp": mail.extract_latest_otp("rohan@mcaet.in")})
    # Faculty approves Student 1 registration (scoped to professor's department/programme/year/section)
    r_prof_approve_s1 = await client.post(
        f"/api/v1/professors/students/{s1_id}/registration-decision",
        headers=prof_headers,
        json={"decision": "approved", "remarks": "Approved by assigned faculty"},
    )
    assert r_prof_approve_s1.status_code == 200
    s1_login = await client.post("/api/v1/auth/login", json={"email": "rohan@mcaet.in", "password": "StudStrong!1"})
    assert s1_login.status_code == 200
    s1_headers = {"Authorization": f"Bearer {s1_login.json()['data']['access_token']}"}

    s2_reg = await client.post(
        "/api/v1/auth/register/student",
        json={
            "full_name": "Priya Singh",
            "email": "priya@mcaet.in",
            "password": "StudStrong!1",
            "confirm_password": "StudStrong!1",
            "enrollment_number": "MCAET26CSE01",
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "admission_year": 2026,
            "current_semester": 1,
            "section_name": "A",
        },
    )
    s2_id = s2_reg.json()["data"]["student_id"]
    await client.post("/api/v1/auth/verify-email", json={"email": "priya@mcaet.in", "otp": mail.extract_latest_otp("priya@mcaet.in")})
    # Out-of-scope professor cannot approve Student 2 registration
    r_prof_forbid_s2 = await client.post(
        f"/api/v1/professors/students/{s2_id}/registration-decision",
        headers=prof_headers,
        json={"decision": "approved", "remarks": "Should be forbidden"},
    )
    assert r_prof_forbid_s2.status_code == 403
    # Admin approves Student 2 registration
    r_admin_approve_s2 = await client.post(
        f"/api/v1/admin/students/{s2_id}/registration-decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "Admin approved"},
    )
    assert r_admin_approve_s2.status_code == 200
    s2_login = await client.post("/api/v1/auth/login", json={"email": "priya@mcaet.in", "password": "StudStrong!1"})
    assert s2_login.status_code == 200
    s2_headers = {"Authorization": f"Bearer {s2_login.json()['data']['access_token']}"}

    # Unauthorized: Student cannot hit admin endpoints
    r_priv_esc = await client.get("/api/v1/admin/dashboard", headers=s1_headers)
    assert r_priv_esc.status_code == 403

    # 5. Document validation + upload for Student 1
    bad_upload = await client.post(
        "/api/v1/documents/upload",
        headers=s1_headers,
        data={"document_type": "tenth_marksheet"},
        files={"file": ("malware.exe", b"MZ\x90\x00not-a-pdf", "application/pdf")},
    )
    assert bad_upload.status_code == 400

    valid_pdf = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"
    ok_upload = await client.post(
        "/api/v1/documents/upload",
        headers=s1_headers,
        data={"document_type": "tenth_marksheet"},
        files={"file": ("10th_marksheet.pdf", valid_pdf, "application/pdf")},
    )
    assert ok_upload.status_code == 201
    doc_id = ok_upload.json()["data"]["id"]

    sem_upload = await client.post(
        "/api/v1/documents/upload",
        headers=s1_headers,
        data={"document_type": "semester_marksheet"},
        files={"file": ("sem1_marksheet.pdf", valid_pdf, "application/pdf")},
    )
    assert sem_upload.status_code == 201
    sem_doc_id = sem_upload.json()["data"]["id"]

    # Unauthorized cross-student document access blocked
    r_cross_doc = await client.get(f"/api/v1/documents/{doc_id}/access-url", headers=s2_headers)
    assert r_cross_doc.status_code == 403

    # Owner and assigned professor can access signed URL
    r_owner_doc = await client.get(f"/api/v1/documents/{doc_id}/access-url", headers=s1_headers)
    assert r_owner_doc.status_code == 200
    assert "access_url" in r_owner_doc.json()["data"]

    r_prof_doc = await client.get(f"/api/v1/documents/{doc_id}/access-url", headers=prof_headers)
    assert r_prof_doc.status_code == 200

    # 6. Student 1 completes multi-step academic wizard + semester result and submits
    await client.put(
        "/api/v1/students/me/personal",
        headers=s1_headers,
        json={
            "full_name": "Rohan Kumar",
            "father_name": "Suresh Kumar",
            "mother_name": "Meena Devi",
            "date_of_birth": "2003-05-14",
            "gender": "Male",
            "mobile_number": "9876500001",
            "email": "rohan@mcaet.in",
            "permanent_address": "Akbarpur, Ambedkar Nagar, U.P.",
            "current_address": "MCAET Hostel, Akbarpur",
            "state": "Uttar Pradesh",
            "district": "Ambedkar Nagar",
            "pin_code": "224122",
        },
    )
    await client.put(
        "/api/v1/students/me/tenth",
        headers=s1_headers,
        json={
            "board_name": "CBSE",
            "school_name": "Kendriya Vidyalaya",
            "passing_year": 2019,
            "roll_number": "1234567",
            "total_marks": 500,
            "obtained_marks": 445,
            "percentage": 89.0,
            "result_status": "Pass",
            "marksheet_doc_id": doc_id,
        },
    )
    await client.put(
        "/api/v1/students/me/twelfth",
        headers=s1_headers,
        json={
            "board_name": "CBSE",
            "school_name": "Kendriya Vidyalaya",
            "stream": "PCM",
            "passing_year": 2021,
            "roll_number": "7654321",
            "total_marks": 500,
            "obtained_marks": 430,
            "percentage": 86.0,
            "result_status": "Pass",
        },
    )
    r_sem = await client.post(
        "/api/v1/academic/semesters",
        headers=s1_headers,
        json={
            "semester_number": 1,
            "academic_session": "2026-27",
            "examination_type": "Regular",
            "result_declaration_date": "2026-12-01",
            "sgpa": 8.45,
            "cgpa": 8.45,
            "result_status": "Pass",
            "marksheet_doc_id": sem_doc_id,
            "subjects": [
                {
                    "subject_name": "Advanced Farm Power Systems",
                    "subject_code": "FMPE-501",
                    "credits": 4,
                    "max_marks": 100,
                    "obtained_marks": 86,
                    "grade": "A",
                }
            ],
        },
    )
    assert r_sem.status_code == 201
    sem_id = r_sem.json()["data"]["id"]

    # M.Tech semester > 4 is rejected
    r_bad_sem = await client.post(
        "/api/v1/academic/semesters",
        headers=s1_headers,
        json={
            "semester_number": 6,
            "academic_session": "2026-27",
            "examination_type": "Regular",
            "result_declaration_date": "2026-12-01",
            "sgpa": 8.0,
            "cgpa": 8.0,
            "result_status": "Pass",
            "marksheet_doc_id": sem_doc_id,
            "subjects": [
                {"subject_name": "Test", "subject_code": "T1", "credits": 3, "max_marks": 100, "obtained_marks": 80, "grade": "A"}
            ],
        },
    )
    assert r_bad_sem.status_code == 400

    r_sub = await client.post("/api/v1/students/me/submit", headers=s1_headers)
    assert r_sub.status_code == 200
    assert r_sub.json()["data"]["application_status"] == "professor_review_pending"

    # 7. Professor assignment scoping: Student 1 visible, Student 2 forbidden!
    r_prof_list = await client.get("/api/v1/professors/students", headers=prof_headers)
    assert r_prof_list.status_code == 200
    listed_ids = [s["id"] for s in r_prof_list.json()["data"]["items"]]
    assert s1_id in listed_ids
    assert s2_id not in listed_ids

    r_prof_forbidden = await client.get(f"/api/v1/professors/students/{s2_id}", headers=prof_headers)
    assert r_prof_forbidden.status_code == 403

    # Professor verifies semester result -> locks it against direct student mutation
    r_ver_sem = await client.post(
        f"/api/v1/professors/students/{s1_id}/verify",
        headers=prof_headers,
        json={"decision": "approved", "remarks": "Verified marksheet", "target_type": "semester", "target_id": sem_id},
    )
    assert r_ver_sem.status_code == 200

    r_mutate_locked = await client.post(
        "/api/v1/academic/semesters",
        headers=s1_headers,
        json={
            "semester_number": 1,
            "academic_session": "2026-27",
            "examination_type": "Regular",
            "result_declaration_date": "2026-12-01",
            "sgpa": 9.9,
            "cgpa": 9.9,
            "result_status": "Pass",
            "marksheet_doc_id": sem_doc_id,
            "subjects": [
                {"subject_name": "Tampered", "subject_code": "FMPE-501", "credits": 4, "max_marks": 100, "obtained_marks": 99, "grade": "O"}
            ],
        },
    )
    assert r_mutate_locked.status_code == 403

    # Admin cannot final-approve before professor approves application
    r_admin_premature = await client.post(
        f"/api/v1/admin/students/{s1_id}/decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "Premature"},
    )
    assert r_admin_premature.status_code == 400

    # Professor approves application -> transitions to admin_review_pending
    r_prof_app = await client.post(
        f"/api/v1/professors/students/{s1_id}/verify",
        headers=prof_headers,
        json={"decision": "approved", "remarks": "All records verified", "target_type": "application"},
    )
    assert r_prof_app.status_code == 200
    assert r_prof_app.json()["data"]["student"]["application_status"] == "admin_review_pending"

    # Admin completes final approval
    r_admin_final = await client.post(
        f"/api/v1/admin/students/{s1_id}/decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "Final institutional approval granted"},
    )
    assert r_admin_final.status_code == 200
    assert r_admin_final.json()["data"]["application_status"] == "approved"

    # Audit logs and CSV export work for Admin
    r_audit = await client.get("/api/v1/admin/audit-logs", headers=admin_headers)
    assert r_audit.status_code == 200
    assert r_audit.json()["data"]["total"] >= 5

    r_csv = await client.get("/api/v1/reports/students?format=csv", headers=admin_headers)
    assert r_csv.status_code == 200
    assert "MCAET26FMPE01" in r_csv.text


@pytest.mark.asyncio
async def test_phd_student_research_profile_and_no_btech_semester_forcing(test_ctx):
    client = test_ctx["client"]
    mail = test_ctx["mail"]

    r_reg = await client.post(
        "/api/v1/auth/register/student",
        json={
            "full_name": "Arjun Scholar",
            "email": "arjun.phd@mcaet.in",
            "password": "PhdStrong!1",
            "confirm_password": "PhdStrong!1",
            "enrollment_number": "MCAET26PHD01",
            "department_code": "SWCE",
            "programme_code": "PHD_SWCE",
            "admission_year": 2026,
            "current_semester": 0,
            "section_name": "A",
        },
    )
    assert r_reg.status_code == 201
    phd_id = r_reg.json()["data"]["student_id"]
    await client.post("/api/v1/auth/verify-email", json={"email": "arjun.phd@mcaet.in", "otp": mail.extract_latest_otp("arjun.phd@mcaet.in")})
    r_admin = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@mcaet.test.edu.in", "password": "AdminStrong!123"},
    )
    admin_headers = {"Authorization": f"Bearer {r_admin.json()['data']['access_token']}"}
    await client.post(
        f"/api/v1/admin/students/{phd_id}/registration-decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "PhD registration approved"},
    )
    login = await client.post("/api/v1/auth/login", json={"email": "arjun.phd@mcaet.in", "password": "PhdStrong!1"})
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['data']['access_token']}"}

    # PhD cannot be forced into B.Tech semester endpoint
    r_sem = await client.post(
        "/api/v1/academic/semesters",
        headers=headers,
        json={
            "semester_number": 1,
            "academic_session": "2026-27",
            "examination_type": "Regular",
            "result_declaration_date": "2026-12-01",
            "sgpa": 8.5,
            "cgpa": 8.5,
            "result_status": "Pass",
            "marksheet_doc_id": "dummy_doc_id",
            "subjects": [{"subject_name": "Sub", "subject_code": "S1", "credits": 3, "max_marks": 100, "obtained_marks": 85, "grade": "A"}],
        },
    )
    assert r_sem.status_code == 400

    # PhD uses dedicated research academic profile
    r_phd = await client.put(
        "/api/v1/students/me/phd-profile",
        headers=headers,
        json={
            "research_topic": "Watershed Hydrological Modeling under Climate Variability",
            "research_registration_number": "PHD-SWCE-2026-01",
            "supervisor_name": "Dr. Vikas Kumar Singh",
            "coursework_records": [
                {"course_code": "SWCE-701", "course_title": "Research Methodology", "credits": 4, "grade": "A", "status": "Completed"}
            ],
            "progress_records": [
                {"review_period": "2026-Q4", "summary": "Literature review completed"}
            ],
            "comprehensive_exam_status": "Cleared",
            "thesis_submission_status": "Synopsis Approved",
        },
    )
    assert r_phd.status_code == 200
    assert r_phd.json()["data"]["phd_profile"]["comprehensive_exam_status"] == "Cleared"
