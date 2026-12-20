# APAAR ID Student Data Management & Verification Platform (SIH26263)

A web-based prototype built for AICTE-approved institutions to register, monitor, and verify student academic records using 12-digit APAAR IDs with DPDP Act privacy consent controls.

## Live Demo
👉 **[Visit Live Website](https://ayanmansoori0706.github.io/apaar-student-portal/)**

## Key Features
- **AICTE Super Admin Dashboard:** Live monitoring of sanctioned seat intake vs. actual admissions, student record approval/rejection, search filters, and audit logs.
- **College Admission Portal:** Single student entry and Bulk CSV upload with automatic 12-digit APAAR format validation, cross-college duplicate ID blocking, and seat limit enforcement.
- **Verification Portal (Employer / University):** Instant verification by 12-digit APAAR ID with privacy-lock detection and consent request workflow.
- **Student Consent Portal:** Digital APAAR ID card view with DPDP-compliant privacy toggle and request approval/denial.

## Tech Stack
- HTML5, CSS3, Vanilla JavaScript
- Browser LocalStorage (simulated central registry & audit trail)
- Hosted on GitHub Pages

## Quick Demo Test IDs
- `123456789012` — Verified student (Consent ON)
- `345678901234` — Privacy-locked student (Test DPDP consent workflow)
