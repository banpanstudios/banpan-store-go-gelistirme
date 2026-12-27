# BANPAN Windows Signing Service

Vercel cannot run Microsoft SignTool. This isolated service runs on a Windows host that owns the
code-signing certificate (PFX file or HSM/CNG-backed certificate in the Windows certificate store)
and exposes an HMAC-authenticated HTTPS API to the BANPAN Store Go backend.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/v1/health` | Reports `signToolAvailable`, timestamp authority, certificate count. |
| `GET` | `/v1/certificates` | Lists signing certificates from the Windows store / PFX (metadata only, never keys). |
| `POST` | `/v1/sign` | Downloads `sourceUrl`, verifies `sha256Before`, signs with `signtool sign /fd SHA256`, attaches an RFC 3161 timestamp (`/tr` + `/td SHA256`), runs `signtool verify /pa /v`, and serves the signed artifact. |
| `POST` | `/v1/verify` | Re-runs `signtool verify /pa /v` on a signed artifact and checks `expectedSha256`. |
| `GET` | `/v1/artifacts/:token/:file` | Serves a signed artifact for the store backend to stream during download. |

All authenticated endpoints require these headers signed with `SIGNING_SERVICE_SECRET`:

```
x-banpan-key-id: <SIGNING_SERVICE_KEY_ID>
x-banpan-timestamp: <epoch ms>
x-banpan-content-sha256: <sha256 hex of raw body>
x-banpan-signature: <hex HMAC-SHA256 of `${method}\n${path}\n${timestamp}\n${bodyHash}`>
```

## Environment

```powershell
$env:SIGNING_SERVICE_SECRET        = "<32+ byte shared secret>"
$env:SIGNING_SERVICE_KEY_ID        = "banpan-store"
# Option A: HSM / CNG-backed certificate in the Windows certificate store
$env:BANPAN_CODESIGN_CERT_THUMBPRINT = "A1B2C3..."; $env:BANPAN_CODESIGN_PROVIDER = "hsm"
# Option B: PFX code-signing certificate
$env:BANPAN_CODESIGN_PFX_PATH      = "C:\secure\banpan-codesign.pfx"
$env:BANPAN_CODESIGN_PFX_PASSWORD  = "<pfx password from secret store>"
$env:SIGNING_PUBLIC_BASE_URL       = "https://sign.banpan.internal"
$env:SIGNING_TIMESTAMP_URL         = "http://timestamp.digicert.com"
```

Never commit `BANPAN_CODESIGN_PFX_PASSWORD` or the secret to source. Use Windows Credential Manager,
a secret vault, or an HSM (PKCS#11 / CNG) in production.

## Run

```powershell
node signing-service\server.mjs
```

On the Vercel project set:
`WINDOWS_SIGNING_SERVICE_URL`, `WINDOWS_SIGNING_SERVICE_SECRET`, `WINDOWS_SIGNING_SERVICE_KEY_ID`,
`WINDOWS_SIGNING_TIMESTAMP_URL`, and `WINDOWS_SIGNING_ARTIFACT_HOSTS` (the artifact/service host).

## Behaviour on failure

- Missing certificate → `503 CERTIFICATE_NOT_FOUND`
- Missing SignTool → `503 SIGNTOOL_MISSING`
- Timestamp failure → `422 TIMESTAMP_FAILED`
- Sign/verify failure → `422 SIGN_FAILED` / `422 VERIFY_FAILED`
- Source hash mismatch → `422 SOURCE_INTEGRITY_FAILED`

The store backend blocks publishing and downloads whenever signing is not in the `signed` state.
