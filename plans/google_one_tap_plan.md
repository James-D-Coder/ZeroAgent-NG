# Google One Tap Automatic Sign-In Plan (Stack Overflow / Quora Style)

## 1. How Stack Overflow & Quora Do This Under the Hood
That slide-down card showing a user's logged-in browser Gmail address(es) (*"Continue as … / Choose an account"*) is **Google Identity Services (GIS) — Google One Tap**, powered by Chrome's **FedCM (Federated Credential Management)** API.

```mermaid
sequenceDiagram
    participant U as User Browser
    participant G as Google One Tap (GIS / FedCM)
    participant FE as Next.js Frontend
    participant BE as FastAPI Backend
    participant DB as Supabase (sellers table)

    FE->>G: Load https://accounts.google.com/gsi/client (if not signed in)
    G-->>U: Automatically slide down account chooser popup
    U->>G: Clicks email (1 tap) or auto-selects returning session
    G-->>FE: Callback receives signed Google ID Token (JWT credential)
    FE->>BE: POST /api/auth/google { credential }
    BE->>BE: Cryptographically verify JWT via google.oauth2.id_token (aud + iss + email_verified)
    BE->>DB: Find SellerRecord by email OR auto-create linked seller
    BE-->>FE: Return AuthResponse { access_token, seller }
    FE->>FE: Save session & fire zeroagent:auth-change across UI
```

**Why this approach is secure & seamless:**
- Websites never read a browser's email list directly (browsers block that for privacy). Instead, Google's isolated FedCM/GIS UI renders the user's emails and only returns a cryptographic **ID Token (JWT)** after the user selects an account (or on repeat visits when `auto_select: true`).
- If an existing email/password landlord (`chief@example.com`) taps their matching verified Google account, the backend links it to their existing `SellerRecord` so none of their properties are lost.

---

## 2. Google Cloud Setup Needed (One-Time, 2 Minutes)
Because Google requires an app identity to verify tokens against:
1. Create (or open) a project in **Google Cloud Console → APIs & Services → Credentials → Create OAuth Client ID (Web application)**.
2. Add **Authorized JavaScript origins**:
   - `http://localhost:3000`
   - `https://zero-agent-ng.vercel.app` (and any Vercel preview domain if used)
3. Set the resulting Client ID cleanly as:
   - Frontend env (`frontend/.env.local` & Vercel): `NEXT_PUBLIC_GOOGLE_CLIENT_ID=<your-client-id>`
   - Backend env (`backend/.env` & Render): `GOOGLE_CLIENT_ID=<your-client-id>`
4. **Graceful fallback:** When `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is unset, One Tap stays dormant without errors and email/password + Demo Seller login continue working normally.

---

## 3. Scope of Implementation

### Backend (`backend/`)
- **[requirements.txt](file:///c:/Users/HOME/hackathon/backend/requirements.txt)** & **[.env.example](file:///c:/Users/HOME/hackathon/backend/.env.example):**
  - Pin `google-auth>=2.35.0` and `requests>=2.31.0` explicitly (already compatible with Python 3.14 & Render).
  - Document `GOOGLE_CLIENT_ID=`.
- **[models.py](file:///c:/Users/HOME/hackathon/backend/app/models.py):**
  - Extend `SellerProfile` and `SellerRecord` with optional `auth_provider: Literal["password", "google"] = "password"` and `avatar_url: Optional[str] = None` (`google_sub: Optional[str] = None` on `SellerRecord`).
  - Add `GoogleAuthRequest(credential: str)` and `SellerProfileUpdateRequest(full_name: Optional[str], phone: Optional[str])`.
- **[auth.py](file:///c:/Users/HOME/hackathon/backend/app/services/auth.py):**
  - Add `verify_google_id_token(credential: str) -> dict` using `google.oauth2.id_token.verify_oauth2_token(...)` with `google.auth.transport.requests.Request()`, enforcing `GOOGLE_CLIENT_ID` audience match and `email_verified is True`.
- **[storage.py](file:///c:/Users/HOME/hackathon/backend/app/storage.py):**
  - Add `update_seller(seller: SellerRecord) -> SellerRecord` so Google logins link `avatar_url` / `google_sub` cleanly and phone updates persist to Supabase `sellers` + local `sellers.json`.
- **[main.py](file:///c:/Users/HOME/hackathon/backend/app/main.py):**
  - Add `POST /api/auth/google`: validates the Google ID Token, matches or auto-creates `SellerRecord`, and issues ZeroAgent NG's signed `AuthResponse`.
  - Add `PATCH /api/auth/me`: lets newly onboarded Google sellers save or update their `phone` / `full_name` in one click.
  - Ensure `get_current_seller`, `register_seller`, and `login_seller` map `auth_provider` and `avatar_url` cleanly onto `SellerProfile`.
- **[test_engine.py](file:///c:/Users/HOME/hackathon/backend/tests/test_engine.py):**
  - Add unit tests mocking `verify_google_id_token` covering: first-time Google account auto-creation, linking to an existing email/password seller without losing listings, rejecting unverified emails (`401`), and updating phone via `PATCH /api/auth/me`.

### Frontend (`frontend/`)
- **[types.ts](file:///c:/Users/HOME/hackathon/frontend/src/lib/types.ts)** & **[api.ts](file:///c:/Users/HOME/hackathon/frontend/src/lib/api.ts):**
  - Add `auth_provider` and `avatar_url` to `SellerProfile`.
  - Add `googleSignIn(credential: string)` and `updateSellerProfile(payload)`.
  - Emit a custom browser event (`"zeroagent:auth-change"`) on login/logout/profile update so `GoogleOneTap`, `Navbar`, and `/landlord` synchronize instantly across tabs/components.
- **`frontend/src/components/GoogleOneTap.tsx`** *(new)* & **[layout.tsx](file:///c:/Users/HOME/hackathon/frontend/src/app/layout.tsx):**
  - Load `https://accounts.google.com/gsi/client` via `next/script` (`strategy="afterInteractive"`).
  - When unauthenticated (`!getStoredSellerToken()`), call `google.accounts.id.initialize({ client_id, callback, auto_select: true, use_fedcm_for_prompt: true, cancel_on_tap_outside: false })` and `google.accounts.id.prompt()`.
  - Cancel the prompt cleanly on sign-out (`google.accounts.id.disableAutoSelect()`) so signing out doesn't immediately log the user right back in in a loop.
  - Render `<GoogleOneTap />` inside `RootLayout` so the popup works seamlessly anywhere on the site (exact Stack Overflow / Quora feel).
- **[Navbar.tsx](file:///c:/Users/HOME/hackathon/frontend/src/components/Navbar.tsx):**
  - When signed in (via One Tap or password), display the user's compact avatar/initial pill linking directly to `/landlord`.
- **[landlord/page.tsx](file:///c:/Users/HOME/hackathon/frontend/src/app/landlord/page.tsx):**
  - Listen for `"zeroagent:auth-change"` so completing One Tap on `/landlord` unlocks the dashboard immediately without a page reload.
  - Render an official **"Continue with Google"** fallback button (`google.accounts.id.renderButton`) inside the Sign In card in case the browser suppressed One Tap or the user dismissed it earlier.
  - If a first-time Google seller has `seller.phone === ""`, display an inline 1-field **"Add Direct WhatsApp / Phone Number"** banner inside the dashboard so buyers have a verified phone number to call.

---

## 4. Verification Plan
- **Backend:** Run `cd c:\Users\HOME\hackathon\backend; .\.venv\Scripts\python.exe -m unittest discover -s tests -v` and confirm all tests pass including mocked Google token verification, linking, and phone onboarding.
- **Frontend:** Run `.\node_modules\.bin\tsc --noEmit`, `npm run lint` (0 errors), and `npm run build` in `frontend/`.
- **Process Log:** Append Entry 22 to `process.md` upon completion.
