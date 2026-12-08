import html
from typing import Any, Dict

from fastapi import APIRouter, Depends, Request
from fastapi.responses import HTMLResponse, Response

from app.core.permissions import require_active_student
from app.database.mongodb import get_database
from app.services.id_card_service import id_card_service

router = APIRouter(prefix="/id-cards", tags=["Digital Student ID Card"])


def _request_origin(request: Request) -> str:
    return f"{request.url.scheme}://{request.url.netloc}"


@router.get("/my")
async def get_my_id_card(
    request: Request,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await id_card_service.get_or_issue_student_id_card(
        db,
        ctx["user"],
        ctx["student"],
        public_verify_base=_request_origin(request),
    )
    return {"success": True, "data": data}


@router.get("/my/pdf")
async def download_my_id_card_pdf(
    request: Request,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Response:
    pdf_bytes = await id_card_service.generate_id_card_pdf_bytes(
        db,
        ctx["user"],
        ctx["student"],
        public_verify_base=_request_origin(request),
    )
    enr = ctx["student"].get("enrollment_number", "student")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=MCAET_ID_{enr}.pdf"},
    )


@router.get("/verify/{token}")
async def verify_id_card_public_json(
    token: str,
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await id_card_service.verify_public_token(db, token)
    return {"success": True, "data": data}


@router.get("/verify-page/{token}", response_class=HTMLResponse)
async def verify_id_card_public_page(
    token: str,
    db: Any = Depends(get_database),
) -> HTMLResponse:
    try:
        info = await id_card_service.verify_public_token(db, token)
        content = f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" />
<title>MCAET ID Verification</title>
<style>
body{{font-family:Inter,Arial,sans-serif;background:#F4F7FB;color:#172B45;padding:24px;}}
.card{{max-width:520px;margin:20px auto;background:#fff;border-radius:14px;border:1px solid #CBD5E1;overflow:hidden;box-shadow:0 6px 20px rgba(0,0,0,.06);}}
.hdr{{background:#123B66;color:#fff;padding:20px;}}
.bd{{padding:22px;}}
.badge{{display:inline-block;background:#DCFCE7;color:#15803D;font-weight:700;padding:4px 12px;border-radius:999px;font-size:12px;margin-bottom:12px;}}
.row{{margin:8px 0;font-size:14px;}}.lbl{{color:#64748B;font-weight:600;width:140px;display:inline-block;}}
</style></head>
<body><div class="card"><div class="hdr">
<div style="font-size:12px;opacity:.85;">MAHAMAYA COLLEGE OF AGRICULTURAL ENGINEERING &amp; TECHNOLOGY</div>
<h2 style="margin:6px 0 0;">Authorized Identity Verification</h2></div>
<div class="bd"><div class="badge">VERIFIED STUDENT IDENTITY</div>
<div class="row"><span class="lbl">Card No:</span> {html.escape(str(info['card_number']))}</div>
<div class="row"><span class="lbl">Full Name:</span> <strong>{html.escape(str(info['full_name']))}</strong></div>
<div class="row"><span class="lbl">Enrollment No:</span> {html.escape(str(info['enrollment_number']))}</div>
<div class="row"><span class="lbl">Department:</span> {html.escape(str(info['department']))}</div>
<div class="row"><span class="lbl">Programme:</span> {html.escape(str(info['programme']))}</div>
<div class="row"><span class="lbl">Admission Year:</span> {html.escape(str(info['admission_year']))}</div>
<div class="row"><span class="lbl">Semester / Sec:</span> Sem {html.escape(str(info['current_semester']))} • Sec {html.escape(str(info['section_name']))}</div>
<p style="font-size:12px;color:#64748B;margin-top:16px;">Only institutional identity attributes are exposed on public QR verification.</p>
</div></div></body></html>"""
        return HTMLResponse(content=content, status_code=200)
    except NotFoundException:
        return HTMLResponse(
            content="<html><body style='font-family:Arial;padding:40px;text-align:center'><h2>ID Card Not Active or Invalid Token</h2></body></html>",
            status_code=404,
        )
