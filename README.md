# 🏥 HealthQuest

A centralized, multi-clinic healthcare platform for Grenada — built to modernize appointment scheduling, secure patient-doctor communication, and clinical record management while preserving strict data isolation between clinics.

**Final Year Project** · B.Sc. Information Technology · St. George's University, Grenada

[![React](https://img.shields.io/badge/React-18.2-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5.0-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Netlify](https://img.shields.io/badge/Netlify-Deployed-00C7B7?logo=netlify&logoColor=white)](https://netlify.com/)

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Features by Role](#-features-by-role)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Database Schema](#-database-schema)
- [Demo Accounts](#-demo-accounts)
- [Project Structure](#-project-structure)
- [Security & Compliance](#-security--compliance)
- [Deployment](#-deployment)
- [Author](#-author)
- [License](#-license)

---

## 🌟 Overview

Grenada's healthcare system currently relies on manual coordination — patients call clinics during business hours, wait on hold, and hope a slot is available. Medical records are siloed per facility, and there is no structured channel for follow-up communication after a visit. When a patient moves between providers, their history does not follow them.

**HealthQuest** addresses this by providing:

- **Real-time appointment booking** across multiple clinics
- **Secure two-way messaging** between patients and their doctors
- **Structured Electronic Medical Records (EMRs)** with full version tracking
- **Patient-controlled consent** governing which clinics can access records
- **Cross-clinic data isolation** enforced at the database layer through row-level security
- **Complete audit logging** of every sensitive operation for compliance

The platform is designed to serve multiple clinics on a single deployment while ensuring that no clinic can ever see another clinic's data. This "centralized but partitioned" model is the architectural core of the project.

---

## ✨ Features by Role

### Patient Dashboard
- Book, reschedule, and cancel appointments across multiple clinics
- View personal health records, including a version history for amended records
- Manage data-sharing consents with per-clinic view/download permissions
- Receive and respond to consent requests initiated by clinics
- Secure real-time messaging with doctors (with read receipts)
- Real-time notification bell for new messages, appointments, and consent updates
- Profile settings (name, phone, avatar, password)

### Doctor Dashboard
- Weekly schedule with both **grid** and **list** views
- Create new Electronic Medical Records (EMRs) with diagnoses, medications, and clinical notes
- Edit existing records — amendments create a new version, preserving the full history
- Respond to patient messages in real time
- View records for patients who have granted consent
- Request additional records from other clinics (see [Cross-Clinic](#cross-clinic-note))
- Real-time notifications and profile settings

### Admin Dashboard
- Approve or deny patient messaging privileges per clinic
- View clinic analytics (patient count, appointment volume, completion rate)
- Manage patient and staff invite codes for self-registration
- Access the full audit log of all sensitive actions in their clinic
- View records for consented patients (same view as doctors)
- Real-time notifications and profile settings

### Cross-Clinic Note
Cross-clinic EHR access requests are implemented at the database and component level but are not currently exposed in the UI. The consent pathway (`StaffConsents.jsx`) already covers patient-controlled record sharing and is the primary workflow demonstrated. Exposing the request workflow in the UI is scoped for a subsequent iteration.

---

## Architecture

HealthQuest follows a three-tier cloud-native architecture:

┌─────────────────────────────────────────────────┐
│ Presentation Layer │
│ React SPA · Vite · Tailwind CSS │
│ Hosted on Netlify CDN │
└──────────────────────┬──────────────────────────┘
│ HTTPS + JWT
▼
┌─────────────────────────────────────────────────┐
│ Application Layer │
│ Supabase Auth · Row-Level Security · Triggers │
│ Realtime WebSockets · Storage │
└──────────────────────┬──────────────────────────┘
│ SQL
▼
┌─────────────────────────────────────────────────┐
│ Data Layer │
│ PostgreSQL (managed by Supabase) │
│ Automatic daily backups · Point-in-time recovery│
└─────────────────────────────────────────────────┘


**Key principles:**
- No traditional application server — business logic lives in PostgreSQL triggers and RLS policies
- All data access is authenticated via JWT and validated server-side, never trusted from the client
- Realtime subscriptions drive live messaging and notifications without polling
- Every clinic-scoped operation includes a `clinic_id` filter enforced by RLS

---

## 🧰 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend framework | React 18 + Vite |
| Styling | Tailwind CSS |
| Animation | Framer Motion |
| Icons | Lucide React |
| Routing | React Router v6 |
| Authentication | Supabase Auth (bcrypt + JWT) |
| Database | Supabase (managed PostgreSQL) |
| Realtime | Supabase Realtime (Postgres CDC over WebSockets) |
| File storage | Supabase Storage (avatar uploads) |
| Deployment | Netlify (frontend + CDN) |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18 or higher
- **npm** v9 or higher
- A **Supabase** account ([supabase.com](https://supabase.com))
- A **Netlify** account (for deployment only)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/healthquest.git
cd healthquest

# 2. Install dependencies
npm install

# 3. Create your local environment file (see section below)
# Create .env.local in the project root

# 4. Start the development server
npm run dev

