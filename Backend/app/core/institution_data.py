"""
Verified publicly available institutional metadata extracted from:
- https://mcaet.vercel.app/
- https://mcaetexamportal.vercel.app/

IMPORTANT:
- This module contains ONLY publicly visible institutional information
  (college name, university name, departments, programmes, public office
  contact details, and public faculty/administration directory reference).
- No private student data or pre-seeded login accounts are included here.
- Academic departments, programmes, sessions, and sections are stored in
  MongoDB so administrators can edit them dynamically.
"""

INSTITUTION_INFO = {
    "college_name": "Mahamaya College of Agricultural Engineering & Technology",
    "college_short_name": "MCAET",
    "college_name_hindi": "महामाया कृषि अभियांत्रिकी एवं प्रौद्योगिकी महाविद्यालय, अकबरपुर, अम्बेडकर नगर",
    "campus_location": "Akbarpur, Ambedkar Nagar, Uttar Pradesh - 224122 (Near Shiv Baba, Faizabad Marg)",
    "university_name": "Acharya Narendra Deva University of Agriculture & Technology",
    "university_short_name": "ANDUAT",
    "university_location": "Kumarganj, Ayodhya, Uttar Pradesh",
    "university_name_hindi": "आचार्य नरेंद्र देव कृषि एवं प्रौद्योगिकी विश्वविद्यालय, कुमारगंज, अयोध्या",
    "approvals": ["Government of Uttar Pradesh", "AICTE", "ICAR"],
    "established_note": "Established 2002 / Founded 2003-04 at Kumarganj, Ayodhya; relocated & renamed in 2005 at Ambedkar Nagar",
    "official_websites": {
        "college_website": "https://mcaet.vercel.app/",
        "exam_portal": "https://mcaetexamportal.vercel.app/",
        "university_website": "https://nduat.org/",
    },
    "public_contacts": {
        "main_office_phones": ["+91 90766 11211", "+91 95588 19753"],
        "dean_office_phone": "+91 5271-222001",
        "registrar_desk_phone": "+91 5271-222003",
        "dean_emails": ["deanmcaet@gmail.com", "deanmcaet2025@gmail.com"],
        "registrar_email": "registrar.anduat@gmail.com",
        "office_timings": "10:00 AM to 5:00 PM IST (Mon-Sat; closed Sundays & University Gazetted Holidays)",
        "admission_admissions_via": {
            "agricultural_engineering": "UPCATET (upcatet.org)",
            "computer_science_engineering": "UPTAC (uptac.admissions.nic.in)",
        },
        "hostels": ["Godavari Hostel", "Kaveri Hostel", "Girls Hostel"],
    },
    "disclaimer": (
        "This Academic Record Management System is designed for Mahamaya College of Agricultural "
        "Engineering & Technology (MCAET), Akbarpur, Ambedkar Nagar. Institutional approval and "
        "official operation remain subject to college administration authorization."
    ),
}

PUBLIC_ADMINISTRATION_REFERENCE = [
    {
        "position": "Hon'ble Vice Chancellor (ANDUAT, Ayodhya)",
        "name": "Dr. Gyanendra Pratap Singh",
        "source": "mcaet.vercel.app",
    },
    {
        "position": "Dean, MCAET (also HOD of SWCE & IDE)",
        "name": "Prof. N.C. Shahi (Dr. Navin Chandra Shahi)",
        "email": "deanmcaet@gmail.com",
        "source": "mcaet.vercel.app",
    },
    {
        "position": "Associate Dean of Student Welfare (ADSW), Chief Hostel Warden & HOD (PFE)",
        "name": "Dr. Vijay Kumar Singh (Dr. V.K. Singh)",
        "source": "mcaet.vercel.app",
    },
    {
        "position": "Technical Coordinator & HOD (REE)",
        "name": "Dr. Pramod Kumar Mishra",
        "source": "mcaet.vercel.app",
    },
    {
        "position": "Training & Placement In-charge (TPO) & Asstt. Hostel Warden (Kaveri Hostel)",
        "name": "Dr. Paul Arjun Sanjay",
        "source": "mcaet.vercel.app",
    },
    {
        "position": "Security In-charge & Hostel Warden (Godavari Hostel)",
        "name": "Dr. Manish Kumar",
        "source": "mcaet.vercel.app",
    },
    {
        "position": "Girls Hostel Warden & HOD (CSE, BEAS)",
        "name": "Dr. Vipul Chaudhary",
        "source": "mcaet.vercel.app",
    },
    {
        "position": "Head of Department (FMPE)",
        "name": "Dr. Birjesh Kumar Yaduvanshi",
        "source": "mcaet.vercel.app",
    },
    {
        "position": "Technical & System Lead (Exam Portal) / Website Contact",
        "name": "Dr. Lalit Kumar",
        "source": "mcaet.vercel.app / mcaetexamportal.vercel.app",
    },
]

PUBLIC_FACULTY_DIRECTORY_REFERENCE = [
    {"name": "Dr. Navin Chandra Shahi (Prof. N.C. Shahi)", "designation": "Professor & Dean, MCAET", "department_code": "PFE"},
    {"name": "Dr. Vijay Kumar Singh (Dr. V.K. Singh)", "designation": "Associate Professor & HOD", "department_code": "PFE"},
    {"name": "Dr. Birjesh Kumar Yaduvanshi", "designation": "Associate Professor & HOD", "department_code": "FMPE"},
    {"name": "Dr. Pramod Kumar Mishra", "designation": "Assistant Professor & HOD (REE)", "department_code": "FMPE"},
    {"name": "Dr. Vipul Chaudhary", "designation": "Assistant Professor & HOD (CSE, BEAS)", "department_code": "PFE"},
    {"name": "Dr. Vikas Kumar Singh", "designation": "Assistant Professor", "department_code": "SWCE"},
    {"name": "Dr. Paul Arjun Sanjay", "designation": "Assistant Professor", "department_code": "REE"},
    {"name": "Dr. Shivam", "designation": "Assistant Professor", "department_code": "IDE"},
    {"name": "Dr. Manish Kumar", "designation": "Assistant Professor", "department_code": "FMPE"},
    {"name": "Dr. Prabhakar Shukla", "designation": "Assistant Professor", "department_code": "FMPE"},
    {"name": "Dr. Neeraj Kumar Singh", "designation": "Assistant Professor", "department_code": "REE"},
    {"name": "Dr. Ankit Parwaliya", "designation": "Assistant Professor (Mathematics)", "department_code": "BEAS"},
    {"name": "Dr. Lalit Kumar", "designation": "Assistant Professor", "department_code": "CSE"},
    {"name": "Er. Akhil Pandey", "designation": "Faculty (Guest Faculty)", "department_code": "CSE"},
    {"name": "Er. Ashish Gupta", "designation": "Faculty", "department_code": "CSE"},
    {"name": "Dr. Sunil Prasad", "designation": "Faculty (Mechanical / Materials Science)", "department_code": "ME"},
    {"name": "Dr. Sanjay Kumar Singh", "designation": "Faculty (Chemistry)", "department_code": "BEAS"},
    {"name": "Dr. Prem Nath Verma (Er. P.N. Verma)", "designation": "Faculty (Electrical Engineering)", "department_code": "BEAS"},
    {"name": "Dr. Yogesh Kumar Kushwaha", "designation": "Faculty (Water Resources / Smart Agriculture / IoT)", "department_code": "SWCE"},
    {"name": "Dr. Sushil Kumar Choudhary", "designation": "Guest Faculty (Mechanical)", "department_code": "BEAS"},
]

SEED_DEPARTMENTS = [
    {
        "code": "FMPE",
        "name": "Farm Machinery & Power Engineering",
        "short_description": (
            "Focuses on designing, developing, refining, and adapting agricultural machinery, "
            "tractor power systems, tillage machinery, and farm automation."
        ),
        "established_year": "2003-04",
        "is_active": True,
    },
    {
        "code": "PFE",
        "name": "Processing & Food Engineering",
        "short_description": (
            "Formerly APRI (est. 2003), renamed PFE in 2016 (also referenced as PEE on Exam Portal). "
            "Covers raw material handling, food preservation, packaging, cold storage, and food quality assurance."
        ),
        "established_year": "2003",
        "is_active": True,
    },
    {
        "code": "SWCE",
        "name": "Soil & Water Conservation Engineering",
        "short_description": (
            "Focuses on hydrology, watershed management, soil erosion control models, "
            "water resource management, and micro-irrigation planning."
        ),
        "established_year": "2003-04",
        "is_active": True,
    },
    {
        "code": "IDE",
        "name": "Irrigation & Drainage Engineering",
        "short_description": (
            "Covers soil-water-plant relationships, canal designs, groundwater hydrology, "
            "surface/sprinkler/drip irrigation, and drainage network modeling."
        ),
        "established_year": "2003-04",
        "is_active": True,
    },
    {
        "code": "REE",
        "name": "Renewable Energy Engineering",
        "short_description": (
            "Integrates teaching and research in solar dryers, biogas production, biomass gasification, "
            "wind power systems, and rural organic waste energy conversion."
        ),
        "established_year": "2016",
        "is_active": True,
    },
    {
        "code": "CSE",
        "name": "Computer Science & Engineering",
        "short_description": (
            "Established under Basic Engineering & Applied Sciences since 2008-09. Covers computational theory, "
            "software systems, AI, Machine Learning, Web Development, and Data Science."
        ),
        "established_year": "2008-09",
        "is_active": True,
    },
    {
        "code": "BEAS",
        "name": "Basic Engineering & Applied Sciences",
        "short_description": (
            "Foundational pillar for all UG programmes since 2008-09 covering physics, chemistry, "
            "applied mathematics, thermodynamics, engineering drawing, and humanities."
        ),
        "established_year": "2008-09",
        "is_active": True,
    },
    {
        "code": "ME",
        "name": "Mechanical Engineering",
        "short_description": (
            "Undergraduate Mechanical Engineering programme listed on MCAET since 2008-09 alongside "
            "Basic Engineering & Applied Sciences."
        ),
        "established_year": "2008-09",
        "is_active": True,
    },
    {
        "code": "AE",
        "name": "Agricultural Engineering",
        "short_description": (
            "Core undergraduate Agricultural Engineering discipline integrating farm mechanization, "
            "post-harvest equipment, soil-water engineering, and machinery design."
        ),
        "established_year": "2003-04",
        "is_active": True,
    },
]

SEED_PROGRAMMES = [
    {
        "code": "BTECH_AE",
        "name": "B.Tech. in Agricultural Engineering",
        "degree_type": "B.Tech",
        "level": "UG",
        "department_code": "AE",
        "total_semesters": 8,
        "duration_years": 4,
        "is_active": True,
    },
    {
        "code": "BTECH_CSE",
        "name": "B.Tech. in Computer Science & Engineering",
        "degree_type": "B.Tech",
        "level": "UG",
        "department_code": "CSE",
        "total_semesters": 8,
        "duration_years": 4,
        "is_active": True,
    },
    {
        "code": "BTECH_ME",
        "name": "B.Tech. in Mechanical Engineering",
        "degree_type": "B.Tech",
        "level": "UG",
        "department_code": "ME",
        "total_semesters": 8,
        "duration_years": 4,
        "is_active": True,
    },
    {
        "code": "MTECH_FMPE",
        "name": "M.Tech. in Farm Machinery & Power Engineering",
        "degree_type": "M.Tech",
        "level": "PG",
        "department_code": "FMPE",
        "total_semesters": 4,
        "duration_years": 2,
        "is_active": True,
    },
    {
        "code": "MTECH_PFE",
        "name": "M.Tech. in Processing & Food Engineering",
        "degree_type": "M.Tech",
        "level": "PG",
        "department_code": "PFE",
        "total_semesters": 4,
        "duration_years": 2,
        "is_active": True,
    },
    {
        "code": "MTECH_SWCE",
        "name": "M.Tech. in Soil & Water Conservation Engineering",
        "degree_type": "M.Tech",
        "level": "PG",
        "department_code": "SWCE",
        "total_semesters": 4,
        "duration_years": 2,
        "is_active": True,
    },
    {
        "code": "MTECH_IDE",
        "name": "M.Tech. in Irrigation & Drainage Engineering",
        "degree_type": "M.Tech",
        "level": "PG",
        "department_code": "IDE",
        "total_semesters": 4,
        "duration_years": 2,
        "is_active": True,
    },
    {
        "code": "MTECH_REE",
        "name": "M.Tech. in Renewable Energy Engineering",
        "degree_type": "M.Tech",
        "level": "PG",
        "department_code": "REE",
        "total_semesters": 4,
        "duration_years": 2,
        "is_active": True,
    },
    {
        "code": "PHD_FMPE",
        "name": "Ph.D. in Farm Machinery & Power Engineering",
        "degree_type": "Ph.D.",
        "level": "PHD",
        "department_code": "FMPE",
        "total_semesters": 0,
        "duration_years": 3,
        "is_active": True,
    },
    {
        "code": "PHD_PFE",
        "name": "Ph.D. in Processing & Food Engineering",
        "degree_type": "Ph.D.",
        "level": "PHD",
        "department_code": "PFE",
        "total_semesters": 0,
        "duration_years": 3,
        "is_active": True,
    },
    {
        "code": "PHD_SWCE",
        "name": "Ph.D. in Soil & Water Conservation Engineering",
        "degree_type": "Ph.D.",
        "level": "PHD",
        "department_code": "SWCE",
        "total_semesters": 0,
        "duration_years": 3,
        "is_active": True,
    },
    {
        "code": "PHD_IDE",
        "name": "Ph.D. in Irrigation & Drainage Engineering",
        "degree_type": "Ph.D.",
        "level": "PHD",
        "department_code": "IDE",
        "total_semesters": 0,
        "duration_years": 3,
        "is_active": True,
    },
]

SEED_ACADEMIC_SESSIONS = [
    {"name": "2024-25", "start_year": 2024, "end_year": 2025, "is_current": False, "is_active": True},
    {"name": "2025-26", "start_year": 2025, "end_year": 2026, "is_current": False, "is_active": True},
    {"name": "2026-27", "start_year": 2026, "end_year": 2027, "is_current": True, "is_active": True},
]
