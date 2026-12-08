from datetime import timedelta

import pytest

from app.core.security import utc_now
from app.models.enums import NotificationCategory
from app.services.notification_service import create_notification


async def _setup_admin_prof_and_students(client, mail):
    # Admin login
    r_adm = await client.post("/api/v1/auth/login", json={"email": "admin@mcaet.test.edu.in", "password": "AdminStrong!123"})
    assert r_adm.status_code == 200
    admin_headers = {"Authorization": f"Bearer {r_adm.json()['data']['access_token']}"}

    # Register & approve Professor for CSE / BTECH_CSE / Year 1 / Section A
    r_prof = await client.post(
        "/api/v1/auth/register/professor",
        json={
            "full_name": "Dr. Rajesh Tiwari",
            "official_email": "rajesh.cse@mcaet.edu.in",
            "password": "ProfStrong!1",
            "confirm_password": "ProfStrong!1",
            "employee_id": "EMP-CSE-101",
            "designation": "Professor",
            "department_code": "CSE",
            "mobile_number": "9876543211",
            "authorization_details": "Office Order MCAET/2026/01",
        },
    )
    assert r_prof.status_code == 201
    prof_id = r_prof.json()["data"]["professor_id"]
    await client.post(
        "/api/v1/auth/verify-email",
        json={"email": "rajesh.cse@mcaet.edu.in", "otp": mail.extract_latest_otp("rajesh.cse@mcaet.edu.in")},
    )
    await client.post(
        f"/api/v1/admin/professors/{prof_id}/decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "Approved"},
    )
    await client.post(
        "/api/v1/admin/professor-assignments",
        headers=admin_headers,
        json={
            "professor_id": prof_id,
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "academic_year": 1,
            "section_name": "A",
            "designation": "Class Advisor",
            "responsibilities": "Attendance & Notices",
        },
    )
    r_plog = await client.post("/api/v1/auth/login", json={"email": "rajesh.cse@mcaet.edu.in", "password": "ProfStrong!1"})
    prof_headers = {"Authorization": f"Bearer {r_plog.json()['data']['access_token']}"}

    # Student 1: CSE, BTECH_CSE, Sem 1, Sec A (inside prof scope)
    r_s1 = await client.post(
        "/api/v1/auth/register/student",
        json={
            "full_name": "Aarav Sharma",
            "email": "aarav@mcaet.in",
            "password": "StudStrong!1",
            "confirm_password": "StudStrong!1",
            "enrollment_number": "MCAET26CSE10",
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "admission_year": 2026,
            "current_semester": 1,
            "section_name": "A",
        },
    )
    s1_id = r_s1.json()["data"]["student_id"]
    s1_uid = r_s1.json()["data"]["user_id"]
    await client.post("/api/v1/auth/verify-email", json={"email": "aarav@mcaet.in", "otp": mail.extract_latest_otp("aarav@mcaet.in")})
    await client.post(
        f"/api/v1/admin/students/{s1_id}/registration-decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "OK"},
    )
    r_s1log = await client.post("/api/v1/auth/login", json={"email": "aarav@mcaet.in", "password": "StudStrong!1"})
    s1_headers = {"Authorization": f"Bearer {r_s1log.json()['data']['access_token']}"}

    # Student 2: AE, BTECH_AE, Sem 3, Sec B (outside prof scope & outside CSE notices)
    r_s2 = await client.post(
        "/api/v1/auth/register/student",
        json={
            "full_name": "Kavya Nair",
            "email": "kavya@mcaet.in",
            "password": "StudStrong!1",
            "confirm_password": "StudStrong!1",
            "enrollment_number": "MCAET25AE20",
            "department_code": "AE",
            "programme_code": "BTECH_AE",
            "admission_year": 2025,
            "current_semester": 3,
            "section_name": "B",
        },
    )
    s2_id = r_s2.json()["data"]["student_id"]
    await client.post("/api/v1/auth/verify-email", json={"email": "kavya@mcaet.in", "otp": mail.extract_latest_otp("kavya@mcaet.in")})
    await client.post(
        f"/api/v1/admin/students/{s2_id}/registration-decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "OK"},
    )
    r_s2log = await client.post("/api/v1/auth/login", json={"email": "kavya@mcaet.in", "password": "StudStrong!1"})
    s2_headers = {"Authorization": f"Bearer {r_s2log.json()['data']['access_token']}"}

    return {
        "admin_headers": admin_headers,
        "prof_id": prof_id,
        "prof_headers": prof_headers,
        "s1_id": s1_id,
        "s1_uid": s1_uid,
        "s1_headers": s1_headers,
        "s2_id": s2_id,
        "s2_headers": s2_headers,
    }


@pytest.mark.asyncio
async def test_notices_scoping_notifications_calendar_and_timetable_conflicts(test_ctx):
    client = test_ctx["client"]
    db = test_ctx["db"]
    mail = test_ctx["mail"]
    env = await _setup_admin_prof_and_students(client, mail)

    admin_headers = env["admin_headers"]
    prof_headers = env["prof_headers"]
    s1_headers = env["s1_headers"]
    s2_headers = env["s2_headers"]

    # 1. Notice with PDF attachment + scheduling + faculty scoping + deduplicated notifications
    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"
    up_att = await client.post(
        "/api/v1/documents/upload",
        headers=admin_headers,
        data={"document_type": "notice_attachment"},
        files={"file": ("exam_schedule.pdf", pdf_bytes, "application/pdf")},
    )
    assert up_att.status_code == 201
    att_doc_id = up_att.json()["data"]["id"]

    # Admin publishes pinned CSE examination notice
    r_n1 = await client.post(
        "/api/v1/notices",
        headers=admin_headers,
        json={
            "title": "CSE Odd Semester Practical Schedule",
            "content": "Practical examinations begin next week in Lab 2.",
            "category": "examination",
            "target_audience": "department",
            "target_departments": ["CSE"],
            "is_pinned": True,
            "is_published": True,
            "attachment_doc_id": att_doc_id,
        },
    )
    assert r_n1.status_code == 201, r_n1.text
    n1_id = r_n1.json()["data"]["id"]

    # Scheduled future notice should NOT be visible to students yet
    tomorrow = (utc_now() + timedelta(days=2)).isoformat()
    r_sched = await client.post(
        "/api/v1/notices",
        headers=admin_headers,
        json={
            "title": "Future Convocation Circular",
            "content": "To be released in two days.",
            "category": "important",
            "target_audience": "all_students",
            "is_published": True,
            "publish_at": tomorrow,
        },
    )
    assert r_sched.status_code == 201

    # Faculty out-of-scope notice forbidden (AE department) -> 403
    r_fac_forbid = await client.post(
        "/api/v1/notices",
        headers=prof_headers,
        json={
            "title": "AE Unauthorized Notice",
            "content": "Should be blocked",
            "category": "academic",
            "target_audience": "department",
            "target_departments": ["AE"],
        },
    )
    assert r_fac_forbid.status_code == 403

    # Faculty in-scope CSE notice succeeds
    r_fac_ok = await client.post(
        "/api/v1/notices",
        headers=prof_headers,
        json={
            "title": "CSE Lab Manual Update",
            "content": "Download updated CS101 manual.",
            "category": "academic",
            "target_audience": "section",
            "target_departments": ["CSE"],
            "target_programmes": ["BTECH_CSE"],
            "target_sections": ["A"],
        },
    )
    assert r_fac_ok.status_code == 201

    # Student 1 (CSE) sees both CSE notices + attachment signed URL, NOT scheduled future notice
    s1_notices = await client.get("/api/v1/notices", headers=s1_headers)
    assert s1_notices.status_code == 200
    s1_titles = [n["title"] for n in s1_notices.json()["data"]["items"]]
    assert "CSE Odd Semester Practical Schedule" in s1_titles
    assert "CSE Lab Manual Update" in s1_titles
    assert "Future Convocation Circular" not in s1_titles

    r_att_url = await client.get(f"/api/v1/notices/{n1_id}/attachment-url", headers=s1_headers)
    assert r_att_url.status_code == 200 and "access_url" in r_att_url.json()["data"]

    # Student 2 (AE) cannot access CSE notice or its attachment URL
    s2_notices = await client.get("/api/v1/notices", headers=s2_headers)
    s2_titles = [n["title"] for n in s2_notices.json()["data"]["items"]]
    assert "CSE Odd Semester Practical Schedule" not in s2_titles
    assert (await client.get(f"/api/v1/notices/{n1_id}/attachment-url", headers=s2_headers)).status_code == 403

    # 2. Notifications: Deduplication & Preferences
    created_first = await create_notification(
        db,
        user_id=env["s1_uid"],
        title="Exam Alert",
        message="Hall ticket live",
        category=NotificationCategory.NOTICE,
        event_key="dedup_test_key_1",
    )
    created_dup = await create_notification(
        db,
        user_id=env["s1_uid"],
        title="Exam Alert",
        message="Hall ticket live",
        category=NotificationCategory.NOTICE,
        event_key="dedup_test_key_1",
    )
    assert created_first is True
    assert created_dup is False

    r_prefs = await client.put(
        "/api/v1/notifications/preferences",
        headers=s1_headers,
        json={"in_app_enabled": True, "email_enabled": False},
    )
    assert r_prefs.status_code == 200
    assert r_prefs.json()["data"]["email_enabled"] is False

    # 3. Academic Calendar & Conflict-Free Timetable
    r_cal = await client.post(
        "/api/v1/calendar",
        headers=admin_headers,
        json={
            "title": "Odd Semester Final Examinations",
            "description": "End-term theory examinations for CSE Sem 1",
            "event_type": "examination",
            "academic_session": "2026-27",
            "start_date": "2026-12-20",
            "end_date": "2026-12-30",
            "department_code": "CSE",
            "semester_number": 1,
        },
    )
    assert r_cal.status_code == 201
    s1_cal = await client.get("/api/v1/calendar", headers=s1_headers)
    assert any(c["title"] == "Odd Semester Final Examinations" for c in s1_cal.json()["data"])

    r_tt1 = await client.post(
        "/api/v1/timetables",
        headers=admin_headers,
        json={
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "semester_number": 1,
            "section_name": "A",
            "academic_session": "2026-27",
            "subject_name": "Programming in Python",
            "subject_code": "CS101",
            "faculty_id": env["prof_id"],
            "classroom": "Room-101",
            "day_of_week": "Monday",
            "start_time": "09:00",
            "end_time": "10:00",
        },
    )
    assert r_tt1.status_code == 201

    # Conflict 1: Same faculty overlapping time (Monday 09:30-10:30, different classroom/dept) -> 409
    r_tt_fac_conflict = await client.post(
        "/api/v1/timetables",
        headers=admin_headers,
        json={
            "department_code": "AE",
            "programme_code": "BTECH_AE",
            "semester_number": 3,
            "section_name": "B",
            "academic_session": "2026-27",
            "subject_name": "Computer Apps",
            "subject_code": "AE202",
            "faculty_id": env["prof_id"],
            "classroom": "Room-205",
            "day_of_week": "Monday",
            "start_time": "09:30",
            "end_time": "10:30",
        },
    )
    assert r_tt_fac_conflict.status_code == 409
    assert r_tt_fac_conflict.json()["error"]["code"] == "TIMETABLE_FACULTY_CONFLICT"

    # Student 1 and Professor both see CS101 on /timetables/my
    s1_tt = await client.get("/api/v1/timetables/my", headers=s1_headers)
    assert len(s1_tt.json()["data"]) == 1
    p_tt = await client.get("/api/v1/timetables/my", headers=prof_headers)
    assert len(p_tt.json()["data"]) == 1


@pytest.mark.asyncio
async def test_attendance_helpdesk_idcard_analytics_completion_and_bulk_import(test_ctx):
    client = test_ctx["client"]
    mail = test_ctx["mail"]
    env = await _setup_admin_prof_and_students(client, mail)

    admin_headers = env["admin_headers"]
    prof_headers = env["prof_headers"]
    s1_headers = env["s1_headers"]
    s1_id = env["s1_id"]

    # 1. Subject-Wise Attendance: Roster + Mark + Duplicate Prevention + Audit Update + Reports
    r_roster = await client.get(
        "/api/v1/attendance/roster?department_code=CSE&programme_code=BTECH_CSE&semester_number=1&section_name=A&subject_code=CS101&attendance_date=2026-12-08",
        headers=prof_headers,
    )
    assert r_roster.status_code == 200
    assert any(r["student_id"] == s1_id for r in r_roster.json()["data"])

    r_mark = await client.post(
        "/api/v1/attendance/mark",
        headers=prof_headers,
        json={
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "semester_number": 1,
            "section_name": "A",
            "subject_code": "CS101",
            "subject_name": "Programming in Python",
            "attendance_date": "2026-12-08",
            "session_label": "Morning Lecture",
            "entries": [{"student_id": s1_id, "status": "absent"}],
        },
    )
    assert r_mark.status_code == 201
    att_rec_id = r_mark.json()["data"]["records"][0]["id"]

    # Duplicate blocked with 409
    r_dup_att = await client.post(
        "/api/v1/attendance/mark",
        headers=prof_headers,
        json={
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "semester_number": 1,
            "section_name": "A",
            "subject_code": "CS101",
            "subject_name": "Programming in Python",
            "attendance_date": "2026-12-08",
            "session_label": "Morning Lecture",
            "entries": [{"student_id": s1_id, "status": "present"}],
        },
    )
    assert r_dup_att.status_code == 409

    # Audit-logged edit from absent -> present
    r_upd_att = await client.patch(
        f"/api/v1/attendance/{att_rec_id}",
        headers=prof_headers,
        json={"status": "present", "reason": "Student arrived with medical slip"},
    )
    assert r_upd_att.status_code == 200
    assert len(r_upd_att.json()["data"]["audit_trail"]) == 2

    s1_att = await client.get("/api/v1/attendance/my", headers=s1_headers)
    assert s1_att.json()["data"]["overall"]["percentage"] == 100.0
    assert s1_att.json()["data"]["subject_wise"][0]["subject_code"] == "CS101"

    r_att_rep = await client.get("/api/v1/attendance/reports?department_code=CSE", headers=admin_headers)
    assert r_att_rep.status_code == 200
    assert r_att_rep.json()["data"]["overall"]["total_records"] == 1

    # 2. Student Helpdesk: Must NOT alter student record before approval; updates ONLY after Admin approval
    r_tkt = await client.post(
        "/api/v1/helpdesk/tickets",
        headers=s1_headers,
        json={
            "category": "Name correction",
            "subject": "Correct spelling in admission register",
            "description": "Change Aarav Sharma to Aarav Kumar Sharma",
            "requested_value": "Aarav Kumar Sharma",
        },
    )
    assert r_tkt.status_code == 201
    tkt_id = r_tkt.json()["data"]["id"]

    # Verified profile must remain unchanged prior to approval
    me_before = await client.get("/api/v1/students/me", headers=s1_headers)
    assert me_before.json()["data"]["student"]["full_name"] == "Aarav Sharma"

    # Faculty cannot apply Admin-only identity correction directly
    r_fac_tkt = await client.post(
        f"/api/v1/helpdesk/tickets/{tkt_id}/review",
        headers=prof_headers,
        json={"status": "Approved", "response_text": "Try applying", "apply_requested_change": True},
    )
    assert r_fac_tkt.status_code == 403

    # Admin approves & applies
    r_adm_tkt = await client.post(
        f"/api/v1/helpdesk/tickets/{tkt_id}/review",
        headers=admin_headers,
        json={"status": "Approved", "response_text": "Verified Aadhaar & updated", "apply_requested_change": True},
    )
    assert r_adm_tkt.status_code == 200
    me_after = await client.get("/api/v1/students/me", headers=s1_headers)
    assert me_after.json()["data"]["student"]["full_name"] == "Aarav Kumar Sharma"

    # 3. Digital Student ID Card + Public QR Verification Strict Privacy
    r_card = await client.get("/api/v1/id-cards/my", headers=s1_headers)
    assert r_card.status_code == 200
    card_data = r_card.json()["data"]
    assert card_data["qr_data_uri"].startswith("data:image/png;base64,")
    assert card_data["full_name"] == "Aarav Kumar Sharma"

    r_card_pdf = await client.get("/api/v1/id-cards/my/pdf", headers=s1_headers)
    assert r_card_pdf.status_code == 200 and r_card_pdf.content.startswith(b"%PDF")

    r_pub = await client.get(f"/api/v1/id-cards/verify/{card_data['verification_token']}")
    assert r_pub.status_code == 200
    pub = r_pub.json()["data"]
    assert pub["valid"] is True and pub["enrollment_number"] == "MCAET26CSE10"
    for forbidden_key in ("email", "mobile_number", "date_of_birth", "address", "documents", "semester_results"):
        assert forbidden_key not in pub

    # 4. Profile Completion + Consolidated Academic Summary PDF + Live Analytics
    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"
    up_sem = await client.post(
        "/api/v1/documents/upload",
        headers=s1_headers,
        data={"document_type": "semester_marksheet"},
        files={"file": ("s1_sem1.pdf", pdf_bytes, "application/pdf")},
    )
    assert up_sem.status_code == 201
    await client.post(
        "/api/v1/academic/semesters",
        headers=s1_headers,
        json={
            "semester_number": 1,
            "academic_session": "2026-27",
            "examination_type": "Regular",
            "result_declaration_date": "2026-12-05",
            "sgpa": 8.75,
            "cgpa": 8.75,
            "result_status": "Pass",
            "marksheet_doc_id": up_sem.json()["data"]["id"],
            "subjects": [
                {"subject_name": "Programming in Python", "subject_code": "CS101", "credits": 4, "max_marks": 100, "obtained_marks": 88, "grade": "A+"}
            ],
        },
    )

    r_comp = await client.get("/api/v1/students/me/completion", headers=s1_headers)
    assert r_comp.status_code == 200 and len(r_comp.json()["data"]["items"]) == 8

    r_sum_pdf = await client.get("/api/v1/reports/students/me/academic-summary/pdf", headers=s1_headers)
    assert r_sum_pdf.status_code == 200 and r_sum_pdf.content.startswith(b"%PDF")

    r_analytics = await client.get("/api/v1/admin/analytics", headers=admin_headers)
    assert r_analytics.status_code == 200
    an = r_analytics.json()["data"]
    assert an["student_analytics"]["total_students"] >= 2
    assert an["academic_analytics"]["total_results_submitted"] >= 1
    assert an["attendance_analytics"]["total_records"] >= 1

    # 5. Bulk Student Import (Preview duplicate/invalid + Error CSV + Commit Valid Only + History)
    r_tpl = await client.get("/api/v1/admin/bulk-import/template?format=xlsx", headers=admin_headers)
    assert r_tpl.status_code == 200

    csv_content = (
        "full_name,email,enrollment_number,department_code,programme_code,admission_year,current_semester,section_name,academic_session\n"
        "Vikram Joshi,vikram.bulk@mcaet.in,MCAET26CSE91,CSE,BTECH_CSE,2026,1,A,2026-27\n"
        "Dup Student,aarav@mcaet.in,MCAET26CSE92,CSE,BTECH_CSE,2026,1,A,2026-27\n"
        "Bad Dept Student,baddept@mcaet.in,MCAET26CSE93,INVALID_DEPT,BTECH_CSE,2026,1,A,2026-27\n"
    ).encode("utf-8")

    r_prev = await client.post(
        "/api/v1/admin/bulk-import/preview",
        headers=admin_headers,
        files={"file": ("students.csv", csv_content, "text/csv")},
    )
    assert r_prev.status_code == 200
    prev = r_prev.json()["data"]
    assert prev["valid_count"] == 1
    assert prev["invalid_count"] == 2

    r_err_csv = await client.post(
        "/api/v1/admin/bulk-import/errors-csv",
        headers=admin_headers,
        json=prev["invalid_rows"],
    )
    assert r_err_csv.status_code == 200 and "Duplicate email in database" in r_err_csv.text

    r_commit = await client.post(
        "/api/v1/admin/bulk-import/commit",
        headers=admin_headers,
        json={
            "csv_or_xlsx_filename": "students.csv",
            "auto_approve": False,
            "rows": prev["valid_rows"] + prev["invalid_rows"],
        },
    )
    assert r_commit.status_code == 200
    assert r_commit.json()["data"]["imported_count"] == 1
    assert r_commit.json()["data"]["skipped_invalid_count"] == 2

    r_imp_hist = await client.get("/api/v1/admin/bulk-import/history", headers=admin_headers)
    assert r_imp_hist.status_code == 200 and len(r_imp_hist.json()["data"]) >= 1
