# LinkSpot — Website Discovery, Submission & Rating Platform

LinkSpot is a full-stack, GSAP-animated website discovery and community rating platform. Users can submit external websites (online stores, tools, educational platforms, and more), explore approved listings with multi-criteria backend filtering, read and write community reviews, save bookmarks, compare websites side-by-side, and visit external websites through a secure redirect confirmation flow.

## Tech Stack

- **Frontend**: React 19, Vite 6, TypeScript, Tailwind CSS v4, GSAP 3.15.1 (`ScrollTrigger`, `Flip`, `SplitText`, `ScrollToPlugin`, `Observer`, `CustomEase`), Lucide Icons
- **Backend**: Python 3.12, Django 6.1, Django REST Framework, Pillow, `django-cors-headers`
- **Database**: PostgreSQL-compatible schema (SQLite fallback for local development)

## Project Structure

```text
linkspot/
├── backend/
│   ├── config/          # Django settings, URLs, WSGI/ASGI
│   ├── core/            # Models, discovery, auth, submission, detail, redirect, admin & SEO views
│   ├── .env.example     # Environment variable template
│   └── requirements.txt
└── frontend/
    ├── public/          # robots.txt
    ├── vendor/gsap/     # Local GSAP 3.15.1 ESM & types
    └── src/
        ├── animations/  # Centralized GSAP config, useGsapContext hook, reusable presets
        ├── components/  # Layout, Navbar, Footer, WebsiteCard (Grid/List), ScrollProgressBar
        ├── context/     # ThemeContext (dark/light), AuthContext
        ├── pages/       # Home, Explore, Details, Redirect, Submit, Auth, Profile, Compare, Admin, Info
        ├── services/    # Typed API clients with CSRF handling
        └── styles/      # Design tokens & centralized z-index hierarchy
```

## Local Development Setup

### 1. Backend (Django + DRF)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

python manage.py migrate
python manage.py seed_demo   # Seeds 13 categories & clearly-marked demo websites
python manage.py createsuperuser  # Optional: create an admin account for /admin
python manage.py runserver 8000
```

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` and `/media` to `http://127.0.0.1:8000`.

## Running Tests & Production Build

```bash
# Backend tests
cd backend
python manage.py test core

# Frontend type-check & production build
cd frontend
npm run build
```

## Production Configuration

Copy `backend/.env.example` to `backend/.env` and configure:
- `DJANGO_SECRET_KEY`: Strong random secret
- `DJANGO_DEBUG=False`
- `DJANGO_ALLOWED_HOSTS`: Your production domain(s)
- `DB_ENGINE=postgres` with `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT`
- `EMAIL_CONFIGURED=True` with `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS=True` for verification & password reset emails
- `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS`

## Security Highlights

- **Open-Redirect Prevention**: `/go/{website_id}` and `/api/go/{website_id}/proceed/` validate stored HTTP/HTTPS URLs from approved database records only and never redirect to query-parameter URLs.
- **Submission Validation**: Strict HTTP/HTTPS scheme enforcement, private/loopback IP rejection, duplicate domain detection, and Pillow image verification.
- **Role-Based Admin Protection**: All `/api/admin/*` endpoints enforce DRF `IsAdminUser` on the server and log moderation actions in `AdminAction`.
- **Auth & Privacy**: CSRF protection, HttpOnly session cookies, generic login error messages, and one active review per user per website.
