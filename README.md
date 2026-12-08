# MCAET Student Academic Record Management System

Full-stack academic record management platform for **Mahamaya College of Agricultural Engineering & Technology (MCAET)**, Akbarpur, Ambedkar Nagar, Uttar Pradesh (Affiliated to **ANDUAT**, Kumarganj, Ayodhya).

## Repository Layout
- [Backend/](file:///f:/College/Backend/README.md) — Python FastAPI + MongoDB Atlas + Cloudinary + Resend + Argon2id + JWT RBAC API (`render.yaml` ready)
- [MCAET College/](file:///f:/College/MCAET%20College/README.md) — React Native CLI TypeScript mobile app (Student, Professor, and Admin portals)

## Professor Assignment Workflow (Admin Guide)
1. Provision initial Admin via `ADMIN_INITIAL_EMAIL` and `ADMIN_INITIAL_PASSWORD` in `Backend/.env`.
2. Faculty members register via **Faculty / Professor Registration** and verify their email via OTP.
3. Admin signs in -> **Faculty** tab -> approves the professor -> taps **Assign Scope** to assign `Department -> Programme -> Academic Year -> Section`.
4. Approved professors can immediately review, verify, request corrections, or approve records **strictly** for students matching their assigned scope.
5. Final institutional approval is completed separately by Admin in the **Students** tab.
