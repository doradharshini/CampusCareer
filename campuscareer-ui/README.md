# CampusCareer AI: Angular UI

The web front end of CampusCareer AI, a single-college alumni platform (roles STUDENT, ALUMNI, ADMIN).
It talks only to the Spring Boot backend; the JSON shapes follow `../docs/api-contract.md` exactly.
All data shown is fake demo data.

## Run it

Requirements: Node 22+, npm 10+, and the backend running on **http://localhost:8080**
(start it with the `demo` Spring profile to get fake users).

```powershell
cd C:\workspace\bin\alumniconnect\campuscareer-ui
npm install
npm start            # = ng serve, opens on http://localhost:4200
```

Log in with a demo account, for example `student1@example.com`, `alumni1@example.com`
(password `Demo-Pass-1`) or `admin@example.com` (password `ChangeMe-Local-1`).

Other commands:

| Command | What it does |
|---|---|
| `npm run build` | Production build into `dist/campuscareer-ui` |
| `npx ng test --watch=false` | Runs the unit tests once (Vitest + jsdom, no browser needed) |

Note: `.npmrc` sets `legacy-peer-deps=true` because npm 10.9 crashes
(`Cannot read properties of null (reading 'edgesOut')`) while resolving Vitest's optional peers on a fresh install.

## Folder structure

```
src/app/
  app.ts, app.config.ts, app.routes.ts   root component, providers, URL -> page table
  core/                                  app-wide, no UI
    models.ts                            TypeScript types mirroring the API contract
    config.ts                            constants (/api prefix, poll interval, upload limits)
    auth/                                SessionStore, AuthService, interceptor, route guards
    api/                                 one HttpClient service per area (profile, resume, referral, ...)
    errors/error-message.ts              turns HTTP errors (problem details) into readable messages
    notifications/unread-count.service.ts  polls the bell count every 30 s
  layout/                                the shell: sidebar + top bar around logged-in pages
  shared/                                small reusable components (pager, chip input, field error, ...)
  features/<area>/                       one folder per page group:
    auth, dashboard, profile, directory, mentors, resume, referrals, ask, notifications, admin, not-found
proxy.conf.json                          dev proxy: /api -> http://localhost:8080
```

## The main Angular ideas, in plain words

- **Standalone components.** A component = a piece of screen (TypeScript class + HTML template + CSS).
  "Standalone" means each component lists what it uses in its own `imports: [...]`; there are no NgModules.

- **Signals.** A signal is a box that holds a value: `count = signal(0)`, read it with `count()`,
  change it with `count.set(1)`. Templates that read a signal update by themselves when it changes.
  `computed(() => ...)` is a value derived from other signals (like a spreadsheet formula).
  This app is *zoneless* (Angular 21 default), so screen updates are driven by signals and events.

- **`inject()`.** Asks Angular for a dependency, like `@Autowired` in Spring:
  `private readonly http = inject(HttpClient);`.

- **New control flow.** `@if (...) { }`, `@for (x of list; track x.id) { }`, `@switch` directly in templates.

- **HttpClient + Observables.** API methods return an Observable: a "recipe" for a request that only runs
  when someone calls `.subscribe(...)`.

- **Interceptor** (`core/auth/auth.interceptor.ts`). A function every HTTP request passes through,
  like a servlet Filter. It adds `Authorization: Bearer <token>`, and on a 401 it clears the session
  and sends you to `/login`.

- **Guards** (`core/auth/auth.guards.ts`). Functions that run before a page opens: `authGuard`
  (must be logged in) and `roleGuard(['ADMIN'])` (must have that role). They are for user experience
  only: the backend still checks every request.

- **Lazy routes.** `loadComponent: () => import('./features/...')` downloads a page's code only the first
  time you open it, so the first screen loads fast.

- **Reactive forms.** Forms described in TypeScript (`fb.group({ email: ['', Validators.required] })`)
  with validation messages shown by `<app-field-error>`; server field errors (`errors` in the problem
  detail) appear under the same fields.

- **Dev proxy.** The UI always calls relative URLs like `/api/auth/login`. During `ng serve`,
  `proxy.conf.json` forwards them to `http://localhost:8080`, so the browser sees one origin and no CORS
  setup is needed in development.
