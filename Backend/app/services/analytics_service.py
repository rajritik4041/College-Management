from typing import Any, Dict, List, Optional


class AnalyticsService:
    async def get_admin_analytics(
        self,
        db: Any,
        *,
        department_code: Optional[str] = None,
        programme_code: Optional[str] = None,
        semester_number: Optional[int] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
    ) -> Dict[str, Any]:
        st_query: Dict[str, Any] = {}
        if department_code:
            st_query["department_code"] = department_code.strip().upper()
        if programme_code:
            st_query["programme_code"] = programme_code.strip().upper()
        if semester_number is not None:
            st_query["current_semester"] = int(semester_number)

        students = await db["students"].find(st_query).to_list(length=10000)
        student_ids = {s["_id"] for s in students}
        student_by_id = {s["_id"]: s for s in students}

        def _count_group(items: List[Dict[str, Any]], key_fn) -> List[Dict[str, Any]]:
            counts: Dict[str, int] = {}
            for item in items:
                k = str(key_fn(item) or "Unknown")
                counts[k] = counts.get(k, 0) + 1
            return [{"label": k, "count": v} for k, v in sorted(counts.items())]

        student_analytics = {
            "total_students": len(students),
            "by_department": _count_group(students, lambda s: s.get("department_code")),
            "by_programme": _count_group(students, lambda s: s.get("programme_code")),
            "by_semester": _count_group(students, lambda s: f"Sem {s.get('current_semester', 0)}"),
            "by_admission_year": _count_group(students, lambda s: s.get("admission_year")),
            "by_section": _count_group(students, lambda s: s.get("section_name")),
        }

        # Academic Analytics
        all_sems = await db["semester_results"].find({}).to_list(length=20000)
        filtered_sems = [
            sem
            for sem in all_sems
            if sem.get("student_id") in student_ids
            and (semester_number is None or int(sem.get("semester_number") or 0) == int(semester_number))
        ]
        if date_from:
            filtered_sems = [s for s in filtered_sems if (s.get("result_declaration_date") or "") >= date_from.strip()]
        if date_to:
            filtered_sems = [s for s in filtered_sems if (s.get("result_declaration_date") or "") <= date_to.strip()]

        sem_sgpa_buckets: Dict[int, List[float]] = {}
        dept_cgpa_buckets: Dict[str, List[float]] = {}
        pass_fail_counts: Dict[str, int] = {}
        pending_academic = 0

        for sem in filtered_sems:
            s_num = int(sem.get("semester_number") or 0)
            if sem.get("sgpa") is not None:
                sem_sgpa_buckets.setdefault(s_num, []).append(float(sem["sgpa"]))
            st_obj = student_by_id.get(sem.get("student_id"))
            if st_obj and sem.get("cgpa") is not None:
                dept_cgpa_buckets.setdefault(st_obj.get("department_code", "-"), []).append(float(sem["cgpa"]))
            rs = sem.get("result_status") or "Unknown"
            pass_fail_counts[rs] = pass_fail_counts.get(rs, 0) + 1
            if (sem.get("verification_status") or "").lower() not in ("approved", "rejected"):
                pending_academic += 1

        academic_analytics = {
            "total_results_submitted": len(filtered_sems),
            "pending_academic_records": pending_academic,
            "semester_sgpa_stats": [
                {
                    "semester": f"Sem {k}",
                    "count": len(vals),
                    "avg_sgpa": round(sum(vals) / len(vals), 2),
                    "min_sgpa": round(min(vals), 2),
                    "max_sgpa": round(max(vals), 2),
                }
                for k, vals in sorted(sem_sgpa_buckets.items())
            ],
            "department_cgpa_stats": [
                {
                    "department": k,
                    "count": len(vals),
                    "avg_cgpa": round(sum(vals) / len(vals), 2),
                }
                for k, vals in sorted(dept_cgpa_buckets.items())
            ],
            "pass_fail_stats": [{"status": k, "count": v} for k, v in sorted(pass_fail_counts.items())],
        }

        # Document Analytics
        all_docs = await db["documents"].find({"is_active": True}).to_list(length=20000)
        # Scope to filtered students when filters applied, otherwise all docs
        scoped_docs = (
            [d for d in all_docs if d.get("student_id") in student_ids]
            if (department_code or programme_code or semester_number is not None)
            else all_docs
        )
        doc_analytics = {
            "total_uploaded": len(scoped_docs),
            "verified": sum(1 for d in scoped_docs if (d.get("verification_status") or "").lower() == "approved"),
            "pending_verification": sum(1 for d in scoped_docs if (d.get("verification_status") or "").lower() in ("pending", "submitted")),
            "rejected": sum(1 for d in scoped_docs if (d.get("verification_status") or "").lower() in ("rejected", "correction_required")),
        }

        # Attendance Analytics
        att_query: Dict[str, Any] = {}
        if department_code:
            att_query["department_code"] = department_code.strip().upper()
        if programme_code:
            att_query["programme_code"] = programme_code.strip().upper()
        if semester_number is not None:
            att_query["semester_number"] = int(semester_number)

        att_rows = await db["attendance"].find(att_query).to_list(length=20000)
        if date_from:
            att_rows = [r for r in att_rows if (r.get("attendance_date") or "") >= date_from.strip()]
        if date_to:
            att_rows = [r for r in att_rows if (r.get("attendance_date") or "") <= date_to.strip()]

        def _att_bucket(key_fn) -> List[Dict[str, Any]]:
            b: Dict[str, Dict[str, Any]] = {}
            for r in att_rows:
                k = str(key_fn(r) or "-")
                if k not in b:
                    b[k] = {"label": k, "total_classes": 0, "present": 0, "percentage": 0.0}
                b[k]["total_classes"] += 1
                if r.get("status") == "present":
                    b[k]["present"] += 1
            for item in b.values():
                t = item["total_classes"]
                item["percentage"] = round((item["present"] * 100.0) / t, 2) if t > 0 else 0.0
            return sorted(b.values(), key=lambda x: x["label"])

        attendance_analytics = {
            "total_records": len(att_rows),
            "overall_percentage": round(
                (sum(1 for r in att_rows if r.get("status") == "present") * 100.0) / len(att_rows),
                2,
            )
            if att_rows
            else 0.0,
            "department_wise": _att_bucket(lambda r: r.get("department_code")),
            "subject_wise": _att_bucket(lambda r: f"{r.get('subject_code')} ({r.get('subject_name')})"),
            "semester_wise": _att_bucket(lambda r: f"Sem {r.get('semester_number')}"),
        }

        return {
            "student_analytics": student_analytics,
            "academic_analytics": academic_analytics,
            "document_analytics": doc_analytics,
            "attendance_analytics": attendance_analytics,
        }


analytics_service = AnalyticsService()
