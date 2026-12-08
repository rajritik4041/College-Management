from pathlib import Path
import pytest

from tests.test_erp_advanced import _setup_admin_prof_and_students


MINIMAL_PDF = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF"


@pytest.mark.asyncio
async def test_phase3_examinations_eligibility_admit_card_and_certificates(test_ctx):
    client = test_ctx["client"]
    mail = test_ctx["mail"]
    env = await _setup_admin_prof_and_students(client, mail)

    admin_headers = env["admin_headers"]
    prof_headers = env["prof_headers"]
    s1_id = env["s1_id"]
    s1_headers = env["s1_headers"]
    s2_headers = env["s2_headers"]

    # 1. Admin creates Examination with min 75% attendance & >=2 marked classes
    r_exam = await client.post(
        "/api/v1/examinations",
        headers=admin_headers,
        json={
            "academic_session": "2026-27",
            "exam_session_name": "End Semester Odd 2026",
            "programme_code": "BTECH_CSE",
            "department_code": "CSE",
            "semester_number": 1,
            "exam_type": "Regular",
            "exam_centre": "MCAET Academic Block A",
            "application_deadline": "2099-12-31",
            "form_published": True,
            "eligibility_rules": {
                "min_attendance_pct": 75.0,
                "require_profile_approved": False,
                "require_minimum_marked_classes": 2,
                "max_allowed_backlogs": 4,
            },
            "schedules": [
                {
                    "subject_code": "CS101",
                    "subject_name": "Engineering Mathematics",
                    "exam_date": "2099-12-10",
                    "start_time": "10:00",
                    "end_time": "13:00",
                    "exam_centre": "Hall 1",
                }
            ],
        },
    )
    assert r_exam.status_code == 201, r_exam.text
    exam_id = r_exam.json()["data"]["id"]

    # Student 1 should fail eligibility before attendance classes are marked
    r_elig_fail = await client.post(
        f"/api/v1/examinations/{exam_id}/apply",
        headers=s1_headers,
        json={"subjects_applied": ["CS101"], "remarks": "First try"},
    )
    assert r_elig_fail.status_code == 403

    # Professor marks 2 present attendance classes for Semester 1
    for dt in ("2026-09-01", "2026-09-02"):
        r_att = await client.post(
            "/api/v1/attendance/mark",
            headers=prof_headers,
            json={
                "attendance_date": dt,
                "department_code": "CSE",
                "programme_code": "BTECH_CSE",
                "semester_number": 1,
                "section_name": "A",
                "subject_code": "CS101",
                "subject_name": "Engineering Mathematics",
                "session_label": "Morning Lecture",
                "entries": [{"student_id": s1_id, "status": "present"}],
            },
        )
        assert r_att.status_code in (200, 201), r_att.text

    # Student 2 (AE dept) cannot apply for CSE exam
    r_s2_fail = await client.post(
        f"/api/v1/examinations/{exam_id}/apply",
        headers=s2_headers,
        json={"subjects_applied": ["CS101"]},
    )
    assert r_s2_fail.status_code == 403

    # Student 1 now qualifies and submits exam form
    r_apply = await client.post(
        f"/api/v1/examinations/{exam_id}/apply",
        headers=s1_headers,
        json={"subjects_applied": ["CS101"], "remarks": "Eligible submission"},
    )
    assert r_apply.status_code == 201, r_apply.text
    app_id = r_apply.json()["data"]["id"]

    # Professor approves application & assigns exam roll number
    r_verify = await client.post(
        f"/api/v1/examinations/applications/{app_id}/verify",
        headers=prof_headers,
        json={"decision": "Approved", "roll_number": "MCAET26R001", "remarks": "Verified"},
    )
    assert r_verify.status_code == 200
    assert r_verify.json()["data"]["roll_number"] == "MCAET26R001"

    # Admit card PDF blocked until admit_cards_published == True
    r_admit_early = await client.get(
        f"/api/v1/examinations/applications/{app_id}/admit-card/pdf",
        headers=s1_headers,
    )
    assert r_admit_early.status_code == 403

    await client.put(
        f"/api/v1/examinations/{exam_id}",
        headers=admin_headers,
        json={"admit_cards_published": True},
    )
    r_admit = await client.get(
        f"/api/v1/examinations/applications/{app_id}/admit-card/pdf",
        headers=s1_headers,
    )
    assert r_admit.status_code == 200
    assert r_admit.headers["content-type"].startswith("application/pdf")
    assert r_admit.content.startswith(b"%PDF")

    # Admin publishes results
    r_res = await client.post(
        f"/api/v1/examinations/{exam_id}/publish-results",
        headers=admin_headers,
        json={"results": [{"application_id": app_id, "student_id": s1_id, "sgpa": 8.65, "result_status": "Pass", "remarks": "Distinction"}]},
    )
    assert r_res.status_code == 200
    assert r_res.json()["data"]["published_count"] == 1

    # 2. Online Certificate Request System (requires staff-uploaded official PDF before issuing)
    r_cert = await client.post(
        "/api/v1/certificates",
        headers=s1_headers,
        json={
            "certificate_type": "Bonafide Certificate",
            "purpose": "Bank Education Loan Verification",
            "additional_description": "Need bonafide for SBI branch",
        },
    )
    assert r_cert.status_code == 201, r_cert.text
    cert_id = r_cert.json()["data"]["id"]
    assert r_cert.json()["data"]["application_number"].startswith("MCAET-CERT-")

    # Cannot issue without official staff upload
    r_issue_block = await client.post(
        f"/api/v1/certificates/{cert_id}/review",
        headers=admin_headers,
        json={"decision": "Issued", "remarks": "Attempt without doc"},
    )
    assert r_issue_block.status_code == 400

    # Staff uploads official signed PDF
    r_staff_up = await client.post(
        "/api/v1/documents/upload",
        headers=admin_headers,
        data={"document_type": "issued_certificate", "document_title": "Signed Bonafide"},
        files={"file": ("bonafide_signed.pdf", MINIMAL_PDF, "application/pdf")},
    )
    assert r_staff_up.status_code == 201, r_staff_up.text
    official_doc_id = r_staff_up.json()["data"]["id"]

    r_issue = await client.post(
        f"/api/v1/certificates/{cert_id}/review",
        headers=admin_headers,
        json={
            "decision": "Issued",
            "remarks": "Issued with Registrar stamp",
            "official_ref_no": "MCAET/REG/2026/BON/01",
            "issued_certificate_doc_id": official_doc_id,
        },
    )
    assert r_issue.status_code == 200
    assert r_issue.json()["data"]["status"] == "Issued"

    r_dl = await client.get(f"/api/v1/certificates/{cert_id}/download-url", headers=s1_headers)
    assert r_dl.status_code == 200
    assert r_dl.json()["data"]["official_ref_no"] == "MCAET/REG/2026/BON/01"
    assert "access_url" in r_dl.json()["data"]


@pytest.mark.asyncio
async def test_phase3_curriculum_isolation_faculty_workload_and_scholarships(test_ctx):
    client = test_ctx["client"]
    mail = test_ctx["mail"]
    env = await _setup_admin_prof_and_students(client, mail)

    admin_headers = env["admin_headers"]
    prof_id = env["prof_id"]
    s1_headers = env["s1_headers"]

    # Historical isolation across academic sessions 2026-27 and 2027-28
    r_sub_26 = await client.post(
        "/api/v1/curriculum/subjects",
        headers=admin_headers,
        json={
            "subject_code": "CS101",
            "subject_name": "Programming Fundamentals",
            "academic_session": "2026-27",
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "semester_number": 1,
            "credits": 4.0,
            "subject_type": "Theory+Practical",
            "syllabus": "C programming basics",
        },
    )
    assert r_sub_26.status_code == 201
    sub_26_id = r_sub_26.json()["data"]["id"]

    r_sub_27 = await client.post(
        "/api/v1/curriculum/subjects",
        headers=admin_headers,
        json={
            "subject_code": "CS101",
            "subject_name": "Programming in Python",
            "academic_session": "2027-28",
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "semester_number": 1,
            "credits": 3.0,
            "subject_type": "Theory",
            "syllabus": "Revised 2027 syllabus",
        },
    )
    assert r_sub_27.status_code == 201

    await client.put(
        "/api/v1/curriculum/snapshots",
        headers=admin_headers,
        json={
            "academic_session": "2026-27",
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "semester_number": 1,
            "subject_codes": ["CS101"],
            "notes": "2026 NEP structure",
        },
    )
    await client.put(
        "/api/v1/curriculum/snapshots",
        headers=admin_headers,
        json={
            "academic_session": "2027-28",
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "semester_number": 1,
            "subject_codes": ["CS101"],
            "notes": "2027 revised structure",
        },
    )

    r_26_list = await client.get("/api/v1/curriculum/subjects?academic_session=2026-27", headers=admin_headers)
    r_27_list = await client.get("/api/v1/curriculum/subjects?academic_session=2027-28", headers=admin_headers)
    assert r_26_list.json()["data"][0]["credits"] == 4.0
    assert r_27_list.json()["data"][0]["credits"] == 3.0

    # Allocate Faculty Subject & check Workload
    r_alloc = await client.post(
        "/api/v1/curriculum/allocations",
        headers=admin_headers,
        json={
            "faculty_id": prof_id,
            "subject_id": sub_26_id,
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "semester_number": 1,
            "section_name": "A",
            "academic_session": "2026-27",
            "weekly_hours": 5.0,
        },
    )
    assert r_alloc.status_code == 201
    r_work = await client.get("/api/v1/curriculum/faculty-workload?academic_session=2026-27", headers=admin_headers)
    assert r_work.status_code == 200
    assert r_work.json()["data"][0]["total_weekly_hours"] == 5.0

    r_my_curr = await client.get("/api/v1/curriculum/my", headers=s1_headers)
    assert r_my_curr.status_code == 200
    assert len(r_my_curr.json()["data"]["subjects"]) >= 1

    # Scholarship Advisory Eligibility & Review
    r_sch = await client.post(
        "/api/v1/scholarships",
        headers=admin_headers,
        json={
            "title": "UP Merit Cum Means Scholarship 2026",
            "provider": "Government of Uttar Pradesh",
            "description": "Financial assistance for eligible engineering students.",
            "eligibility_criteria": "CGPA >= 7.5 and Income below limit",
            "required_documents": ["Income Certificate", "Fee Receipt"],
            "opening_date": "2025-01-01",
            "closing_date": "2099-12-31",
            "min_cgpa": 7.5,
            "status": "Published",
        },
    )
    assert r_sch.status_code == 201
    sch_id = r_sch.json()["data"]["id"]

    # Student 1's incomplete profile must trigger advisory manual verification flag (never auto-eligible)
    r_sch_list = await client.get("/api/v1/scholarships", headers=s1_headers)
    assert r_sch_list.status_code == 200
    sch_item = r_sch_list.json()["data"][0]
    assert sch_item["eligibility_advisory"]["requires_manual_verification"] is True
    assert sch_item["eligibility_advisory"]["profile_verified_complete"] is False

    # Student uploads supporting doc & applies
    r_sup = await client.post(
        "/api/v1/documents/upload",
        headers=s1_headers,
        data={"document_type": "scholarship_doc", "document_title": "Income Certificate"},
        files={"file": ("income_cert.pdf", MINIMAL_PDF, "application/pdf")},
    )
    assert r_sup.status_code == 201
    sup_doc_id = r_sup.json()["data"]["id"]

    r_sch_app = await client.post(
        f"/api/v1/scholarships/{sch_id}/apply",
        headers=s1_headers,
        json={"supporting_doc_ids": [sup_doc_id], "statement": "Requesting merit scholarship", "declared_family_income": 180000},
    )
    assert r_sch_app.status_code == 201
    sch_app_id = r_sch_app.json()["data"]["id"]

    # Empty rejection remarks must be rejected; valid remarks succeed
    r_bad_rej = await client.post(
        f"/api/v1/scholarships/applications/{sch_app_id}/review",
        headers=admin_headers,
        json={"decision": "Rejected", "remarks": ""},
    )
    assert r_bad_rej.status_code == 400

    r_good_app = await client.post(
        f"/api/v1/scholarships/applications/{sch_app_id}/review",
        headers=admin_headers,
        json={"decision": "Approved", "remarks": "Income & marksheets manually verified."},
    )
    assert r_good_app.status_code == 200
    assert r_good_app.json()["data"]["status"] == "Approved"


@pytest.mark.asyncio
async def test_phase3_placement_alumni_privacy_grievance_anonymity_search_and_backups(test_ctx):
    client = test_ctx["client"]
    db = test_ctx["db"]
    mail = test_ctx["mail"]
    env = await _setup_admin_prof_and_students(client, mail)

    admin_headers = env["admin_headers"]
    prof_headers = env["prof_headers"]
    s1_headers = env["s1_headers"]
    s2_headers = env["s2_headers"]

    # 1. Placement & RBAC Resume Protection
    r_res_up = await client.post(
        "/api/v1/documents/upload",
        headers=s1_headers,
        data={"document_type": "placement_resume", "document_title": "Aarav Resume"},
        files={"file": ("aarav_resume.pdf", MINIMAL_PDF, "application/pdf")},
    )
    assert r_res_up.status_code == 201
    resume_doc_id = r_res_up.json()["data"]["id"]

    r_pprof = await client.put(
        "/api/v1/placements/profile/me",
        headers=s1_headers,
        json={
            "skills": ["Python", "IoT", "Agricultural Drones"],
            "career_summary": "Agri-Tech Software Engineer",
            "preferred_roles": ["SDE", "Data Analyst"],
            "resume_doc_id": resume_doc_id,
            "projects": [{"title": "Crop Moisture Sensor", "description": "Real-time ESP32 telemetry", "tech_stack": "Python, MQTT"}],
            "certifications": [{"name": "AWS Cloud Practitioner", "issuer": "Amazon"}],
        },
    )
    assert r_pprof.status_code == 200
    assert "Python" in r_pprof.json()["data"]["skills"]

    r_opp = await client.post(
        "/api/v1/placements/opportunities",
        headers=admin_headers,
        json={
            "title": "Agri-Tech Python Intern",
            "company_name": "KisanCloud Labs",
            "opportunity_type": "Internship",
            "description": "Build telemetry dashboards for smart irrigation.",
            "eligible_departments": ["CSE"],
            "eligible_programmes": ["BTECH_CSE"],
            "eligible_semesters": [1],
            "required_skills": ["Python"],
            "min_cgpa": 0.0,
            "deadline": "2099-12-31",
            "status": "Open",
        },
    )
    assert r_opp.status_code == 201
    opp_id = r_opp.json()["data"]["id"]

    # Student 2 (AE dept) blocked from CSE opportunity
    r_s2_opp = await client.post(f"/api/v1/placements/opportunities/{opp_id}/apply", headers=s2_headers, json={})
    assert r_s2_opp.status_code == 403

    r_s1_opp = await client.post(
        f"/api/v1/placements/opportunities/{opp_id}/apply",
        headers=s1_headers,
        json={"cover_note": "Built Crop Moisture Sensor"},
    )
    assert r_s1_opp.status_code == 201
    papp_id = r_s1_opp.json()["data"]["id"]

    # Strict RBAC: Student & regular Professor cannot list opportunity applications/resumes/contacts
    assert (await client.get(f"/api/v1/placements/opportunities/{opp_id}/applications", headers=s1_headers)).status_code == 403
    assert (await client.get(f"/api/v1/placements/opportunities/{opp_id}/applications", headers=prof_headers)).status_code == 403

    # Authorized Admin CAN view resumes & contact info
    r_admin_apps = await client.get(f"/api/v1/placements/opportunities/{opp_id}/applications", headers=admin_headers)
    assert r_admin_apps.status_code == 200
    assert len(r_admin_apps.json()["data"]) == 1
    assert r_admin_apps.json()["data"][0]["resume"]["doc_id"] == resume_doc_id

    # Admin candidate filter & status progression
    r_cand = await client.get("/api/v1/placements/candidates?skill=Python", headers=admin_headers)
    assert r_cand.status_code == 200
    assert len(r_cand.json()["data"]) >= 1

    await client.post(
        f"/api/v1/placements/applications/{papp_id}/status",
        headers=admin_headers,
        json={"status": "Shortlisted", "remarks": "Round 1 cleared"},
    )
    r_stats = await client.get("/api/v1/placements/stats", headers=s1_headers)
    assert r_stats.status_code == 200
    assert r_stats.json()["data"]["shortlisted_count"] == 1

    # 2. Alumni Strict Opt-In Consent & Historical Verification
    r_alum = await client.post(
        "/api/v1/alumni/register",
        json={
            "full_name": "Er. Aarav Alumni",
            "email": "aarav.alum@example.com",
            "phone": "9998887776",
            "enrollment_number": "MCAET26CSE10",
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "graduation_year": 2024,
            "current_company": "AgroAI",
            "job_title": "ML Engineer",
            "mentorship_available": True,
            "public_consent": {
                "show_in_directory": True,
                "share_email": False,
                "share_phone": False,
                "share_company_role": True,
                "share_location": False,
                "share_linkedin": False,
            },
        },
    )
    assert r_alum.status_code == 201, r_alum.text
    assert r_alum.json()["data"]["historical_match_found"] is True
    alum_id = r_alum.json()["data"]["id"]

    # Hidden from students until Admin approval
    assert len((await client.get("/api/v1/alumni/directory", headers=s2_headers)).json()["data"]) == 0

    await client.post(
        f"/api/v1/alumni/{alum_id}/verify",
        headers=admin_headers,
        json={"decision": "Approved", "remarks": "Enrollment matched"},
    )
    r_dir = await client.get("/api/v1/alumni/directory", headers=s2_headers)
    assert r_dir.status_code == 200
    assert len(r_dir.json()["data"]) == 1
    visible_entry = r_dir.json()["data"][0]
    assert visible_entry["current_company"] == "AgroAI"
    assert "email" not in visible_entry
    assert "phone" not in visible_entry

    r_evt = await client.post(
        "/api/v1/alumni/events",
        headers=admin_headers,
        json={
            "title": "Annual MCAET Alumni Meet",
            "event_type": "Reunion",
            "event_date": "2099-11-15",
            "venue_or_link": "Main Auditorium",
            "description": "Networking with alumni across batches",
        },
    )
    assert r_evt.status_code == 201

    # 3. Feedback & Grievance Genuine Anonymity
    r_fb = await client.post(
        "/api/v1/feedback",
        headers=s1_headers,
        json={
            "category": "Laboratory Facilities",
            "subject": "GPU workstation upgrade",
            "rating": 4,
            "comments": "Need faster storage in CSE Lab 2",
            "is_anonymous": True,
        },
    )
    assert r_fb.status_code == 201
    fb_rows = await db["feedback"].find({}).to_list(10)
    assert len(fb_rows) == 1
    assert "user_id" not in fb_rows[0] and "submitter_name" not in fb_rows[0]

    # Personal attachment rejected on anonymous grievances
    r_grv_bad = await client.post(
        "/api/v1/grievances",
        headers=s1_headers,
        json={
            "category": "Academic Issues",
            "subject": "Anonymous check",
            "description": "Should block personal attachment",
            "attachment_doc_ids": [resume_doc_id],
            "is_anonymous": True,
        },
    )
    assert r_grv_bad.status_code == 400

    r_grv = await client.post(
        "/api/v1/grievances",
        headers=s1_headers,
        json={
            "category": "Academic Issues",
            "subject": "Lab schedule overlap",
            "description": "Two core labs clash on Tuesday afternoon.",
            "assigned_department": "CSE",
            "is_anonymous": True,
        },
    )
    assert r_grv.status_code == 201
    ticket_code = r_grv.json()["data"]["ticket_id"]
    ticket_obj_id = r_grv.json()["data"]["id"]
    grv_rows = await db["grievance_tickets"].find({"ticket_id": ticket_code}).to_list(5)
    assert "user_id" not in grv_rows[0] and "student_id" not in grv_rows[0] and "submitter_email" not in grv_rows[0]

    # Professor of CSE sees & responds to CSE ticket
    r_grv_prof = await client.get("/api/v1/grievances", headers=prof_headers)
    assert r_grv_prof.status_code == 200
    assert any(t["ticket_id"] == ticket_code for t in r_grv_prof.json()["data"])

    r_grv_resp = await client.post(
        f"/api/v1/grievances/{ticket_obj_id}/respond",
        headers=prof_headers,
        json={"status": "Resolved", "response_message": "Lab timing shifted to Wednesday."},
    )
    assert r_grv_resp.status_code == 200
    assert r_grv_resp.json()["data"]["status"] == "Resolved"

    r_track = await client.get(f"/api/v1/grievances/track/{ticket_code}", headers=s1_headers)
    assert r_track.status_code == 200
    assert r_track.json()["data"]["status"] == "Resolved"

    # 4. Global Search, Saved Report Filters, Health & Private Backups
    r_gs = await client.get("/api/v1/admin/global-search?q=Aarav", headers=admin_headers)
    assert r_gs.status_code == 200
    assert r_gs.json()["data"]["total_students"] >= 1

    r_sf = await client.post(
        "/api/v1/reports/saved-filters",
        headers=admin_headers,
        json={"name": "CSE First Year", "report_scope": "students", "filters": {"department_code": "CSE", "semester": 1}},
    )
    assert r_sf.status_code == 201
    sf_id = r_sf.json()["data"]["id"]
    assert len((await client.get("/api/v1/reports/saved-filters", headers=admin_headers)).json()["data"]) == 1
    assert (await client.delete(f"/api/v1/reports/saved-filters/{sf_id}", headers=admin_headers)).status_code == 200

    r_health = await client.get("/api/v1/admin/system/health-metrics", headers=admin_headers)
    assert r_health.status_code == 200
    assert r_health.json()["data"]["database_connected"] is True

    # Create Private Backup, mutate a collection, verify download & SHA-256 restore, then cleanup disk archive
    r_bkp = await client.post("/api/v1/admin/system/backups", headers=admin_headers)
    assert r_bkp.status_code == 201, r_bkp.text
    bkp_id = r_bkp.json()["data"]["id"]
    bkp_filename = r_bkp.json()["data"]["filename"]

    # Non-admin blocked from backups
    assert (await client.get("/api/v1/admin/system/backups", headers=s1_headers)).status_code == 403

    r_bkp_dl = await client.get(f"/api/v1/admin/system/backups/{bkp_id}/download", headers=admin_headers)
    assert r_bkp_dl.status_code == 200
    assert "collections" in r_bkp_dl.json()

    # Mutate feedback collection & restore
    await db["feedback"].delete_many({})
    assert len(await db["feedback"].find({}).to_list(10)) == 0

    r_rest = await client.post(
        f"/api/v1/admin/system/backups/{bkp_id}/restore",
        headers=admin_headers,
        json={"confirm_restore": True, "collections": ["feedback"]},
    )
    assert r_rest.status_code == 200
    assert r_rest.json()["data"]["sha256_verified"] is True
    assert len(await db["feedback"].find({}).to_list(10)) == 1

    # Remove test backup file cleanly from disk
    bkp_path = Path(__file__).resolve().parents[1] / ".private_backups" / bkp_filename
    if bkp_path.exists():
        bkp_path.unlink()
