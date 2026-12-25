# SmartHRX — AI-Powered Employee Management System

SmartHRX is a SaaS-style HR management web application that helps companies manage employees, attendance, leave, payroll, recruitment and reports from one dashboard, with AI-assisted features.

> **Final-year project:** SmartHRX was built as the final-year project for Kamran Javed's Software Engineering degree, as a team project with his teammate.

## Features

- Authentication with role-protected routes (admin / employee views)
- Company and employee dashboards with analytics charts
- Employee management
- Attendance tracking, including AI attendance analysis
- Task management and leave management
- Payroll tracking
- Recruitment module
- Reports and company settings
- AI assistant, powered by Supabase Edge Functions (`ai-assistant`, `ai-attendance-analysis`, `ai-face-verification`)
- Supabase database with migrations and realtime subscriptions

## Tech Stack

React 18 · TypeScript · Vite · Tailwind CSS · shadcn/ui · Supabase (Auth, Database, Edge Functions) · React Query · React Router · Recharts · React Hook Form · Zod

## Getting Started

```bash
npm install
cp .env.example .env   # then add your own Supabase values
npm run dev
```

## Environment Variables

Create a local `.env` file (never commit it). Names only:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Supabase Edge Functions read their secrets from Supabase project secrets (for example `LOVABLE_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) — set those in the Supabase dashboard, never in code.

## Screenshots

> TODO: Add 2–3 real screenshots here (home/dashboard, main feature, mobile view) before featuring this project.

## Author

**Kamran Javed** — Frontend Developer (React.js & Next.js), Lahore, Pakistan.
- GitHub: https://github.com/kamranjaved590
- LinkedIn: https://www.linkedin.com/in/kamran-javed-0a9706436
