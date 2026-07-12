# LikhaOps Local Secret Storage (Windows Workstation)

Why this exists: **both repositories live under OneDrive-synced paths.** A
git-ignored `.env.local` inside the repo would still be uploaded to OneDrive
— off-device. Operational integration secrets therefore never live inside
the repository tree.

## Storage location

Preferred, in order:

1. **Windows Credential Manager / PowerShell SecretManagement** (no file at
   rest; wire it into the launcher when adopted).
2. **External secrets file with restrictive ACLs** (implemented today):

```text
C:\Users\63927\.likhaops-secrets\hub-likha.env
```

Format (values from the HUB Likha key-provisioning runbook):

```text
HUB_LIKHA_INTERNAL_BASE_URL=https://<vps-tailscale-hostname>:8443
HUB_LIKHA_INTEGRATION_KEY_ID=likhaops-local-primary
HUB_LIKHA_INTEGRATION_HMAC_SECRET=<provisioned secret>
```

Lock the directory down to the current user only:

```powershell
icacls "$env:USERPROFILE\.likhaops-secrets" /inheritance:r /grant:r "$env:USERNAME:(OI)(CI)F"
```

## Rules

- Never committed; never under OneDrive; never in screenshots, logs,
  terminal output, or screen-shared editor tabs.
- Never `NEXT_PUBLIC_`-prefixed; only `src/lib/hub-likha/config.ts` reads
  these variables, server-side.
- Rotate before workstation transfer/repair/retirement; delete the
  directory when the device is retired.
- The post-build scanner (`npm run check:bundle-secrets`) proves no secret
  material reaches `.next/static`; run it after every build.

## Operational launch

Use the launcher — it loads the external file into process env only,
refuses OneDrive paths, refuses `DEV_AUTH_BYPASS`, and binds to localhost:

```powershell
powershell -ExecutionPolicy Bypass -File apps\admin-dashboard\scripts\start-likhaops.ps1
```

Runtime posture it enforces / relies on:

- `next start -H 127.0.0.1` — never bound to `0.0.0.0`, not reachable from
  the LAN.
- Production build ⇒ `NODE_ENV=production` ⇒ `DEV_AUTH_BYPASS` is inert by
  code (`src/lib/access.ts`), and the launcher refuses it anyway.
- The Leads page sits behind LikhaOps authentication (`src/proxy.ts`
  session gate); unauthenticated visitors are redirected to `/login`.
- The browser never calls HUB Likha; only the local server does, over the
  tailnet.
