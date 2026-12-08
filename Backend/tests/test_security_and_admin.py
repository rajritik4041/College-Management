import pytest

from app.core.logging import sanitize_dict


def test_sensitive_data_masking_in_logs():
    raw = {
        "email": "user@mcaet.in",
        "password": "PlainPassword123!",
        "nested": {"access_token": "jwt.token.here", "otp": "123456"},
    }
    masked = sanitize_dict(raw)
    assert masked["email"] == "user@mcaet.in"
    assert masked["password"] == "***REDACTED***"
    assert masked["nested"]["access_token"] == "***REDACTED***"
    assert masked["nested"]["otp"] == "***REDACTED***"


@pytest.mark.asyncio
async def test_logout_revocation_account_suspension_correction_unlock_and_admin_configs(test_ctx):
    client = test_ctx["client"]
    mail = test_ctx["mail"]

    # Login admin
    r_admin = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@mcaet.test.edu.in", "password": "AdminStrong!123"},
    )
    admin_headers = {"Authorization": f"Bearer {r_admin.json()['data']['access_token']}"}

    # Admin manages departments, programmes, sessions, sections, and settings
    r_dept = await client.put(
        "/api/v1/admin/departments",
        headers=admin_headers,
        json={
            "code": "FMPE",
            "name": "Farm Machinery & Power Engineering",
            "short_description": "Updated official description",
            "established_year": "2003-04",
            "is_active": True,
        },
    )
    assert r_dept.status_code == 200

    r_sess = await client.put(
        "/api/v1/admin/sessions",
        headers=admin_headers,
        json={"name": "2027-28", "start_year": 2027, "end_year": 2028, "is_current": True, "is_active": True},
    )
    assert r_sess.status_code == 200

    r_sec = await client.put(
        "/api/v1/admin/sections",
        headers=admin_headers,
        json={"name": "C", "department_code": "CSE", "programme_code": "BTECH_CSE", "academic_year": 1, "is_active": True},
    )
    assert r_sec.status_code == 200

    # Register and verify a B.Tech student
    s_reg = await client.post(
        "/api/v1/auth/register/student",
        json={
            "full_name": "Kiran Patel",
            "email": "kiran@mcaet.in",
            "password": "KiranStrong!1",
            "confirm_password": "KiranStrong!1",
            "enrollment_number": "MCAET26CSE09",
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "admission_year": 2026,
            "current_semester": 2,
            "section_name": "A",
        },
    )
    user_id = s_reg.json()["data"]["user_id"]
    student_id = s_reg.json()["data"]["student_id"]
    await client.post("/api/v1/auth/verify-email", json={"email": "kiran@mcaet.in", "otp": mail.extract_latest_otp("kiran@mcaet.in")})
    await client.post(
        f"/api/v1/admin/students/{student_id}/registration-decision",
        headers=admin_headers,
        json={"decision": "approved", "remarks": "Approved for testing"},
    )

    login = await client.post("/api/v1/auth/login", json={"email": "kiran@mcaet.in", "password": "KiranStrong!1"})
    assert login.status_code == 200
    s_access = login.json()["data"]["access_token"]
    s_refresh = login.json()["data"]["refresh_token"]
    s_headers = {"Authorization": f"Bearer {s_access}"}

    # Submit a correction request
    r_corr = await client.post(
        "/api/v1/students/me/correction-requests",
        headers=s_headers,
        json={
            "target_type": "personal",
            "reason": "Typo in father name",
            "requested_changes": "Update father name spelling",
        },
    )
    assert r_corr.status_code == 201
    corr_id = r_corr.json()["data"]["id"]

    # Admin resolves correction request
    r_res = await client.post(
        f"/api/v1/admin/correction-requests/{corr_id}/resolve?decision=approved&remarks=Approved+for+edit",
        headers=admin_headers,
    )
    assert r_res.status_code == 200
    assert r_res.json()["data"]["status"] == "approved"

    # Logout revokes active token immediately
    r_out = await client.post("/api/v1/auth/logout", headers=s_headers, json={"refresh_token": s_refresh})
    assert r_out.status_code == 200

    r_after_logout = await client.get("/api/v1/students/me", headers=s_headers)
    assert r_after_logout.status_code == 401

    # Login again, then Admin suspends account -> access immediately blocked
    login2 = await client.post("/api/v1/auth/login", json={"email": "kiran@mcaet.in", "password": "KiranStrong!1"})
    s_headers2 = {"Authorization": f"Bearer {login2.json()['data']['access_token']}"}

    r_susp = await client.patch(
        f"/api/v1/admin/users/{user_id}/status",
        headers=admin_headers,
        json={"status": "suspended", "reason": "Policy review"},
    )
    assert r_susp.status_code == 200

    r_blocked = await client.get("/api/v1/students/me", headers=s_headers2)
    assert r_blocked.status_code == 401 or r_blocked.status_code == 403
