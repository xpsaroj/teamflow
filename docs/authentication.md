# Authentication and sessions

## Email verification

1. Enter your address on `/register`. `POST /api/auth/verification` returns the same HTTP 202 response for new and existing addresses. The response creates no account or session. Verified users receive sign-in instructions.
2. Open the latest email within 15 minutes. The browser removes the credential from the URL fragment and posts it to `/api/auth/verification/preview`. Previewing a link is safe to repeat. If you reload after the browser clears the fragment, reopen the email.
3. New users enter a name and password. `POST /api/auth/register` requires the credential and matching address. One transaction checks the proof, creates the verified user, records pending invitations and starts the session. A valid pending invitation can prove the address for a new account. Joining still requires an explicit decision.

The API allows five verification requests per email per 15 minutes and 30 per network address per minute. Requests within 60 seconds keep the original link. A later request replaces it. Redis holds job IDs. PostgreSQL holds a digest, the email and expiry. The API and worker use a purpose-specific HMAC with the existing `PASSWORD_RESET_SECRET`. Keep that secret identical on both services. Use the public HTTPS origin for `WEB_URL` and disable email click tracking on authentication links so fragments survive intact.

### Existing accounts

Migration `0012` leaves previous addresses unverified and keeps active sessions until their normal expiry or revocation. The next correct password sign-in sends a verification email and returns HTTP 403 with code `EMAIL_VERIFICATION_REQUIRED`. Open the link and enter the current password again. Verification ends older sessions and signs you in. Subsequent sign-ins use the password alone. Completing a password reset also verifies the address. Existing users who cannot access their old inbox need assistance recovering the mailbox.

## Session security

Production browser requests go directly to `https://api-<APP_DOMAIN>` with credentials. NestJS accepts the exact HTTPS web origin and checks the `X-Teamflow-CSRF: 1` header on mutations. CORS preflight results can be reused for up to ten minutes. In local Docker, Next.js proxies the same paths, checks writes and uses host-only cookies. See [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

### Split-host cookies

Both production cookies use Secure, HttpOnly, SameSite=Lax and Path=/, with no Domain attribute. The browser sends them only to the API hostname. The web and API hosts must be HTTPS siblings on the same site. [Cookie scoping](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)

| Cookie                    | Purpose                                                |
| ------------------------- | ------------------------------------------------------ |
| `__Host-teamflow-access`  | Short-lived access JWT for API requests and Socket.IO. |
| `__Host-teamflow-refresh` | Rotating renewal credential accepted by the API.       |

The web host serves a loading view for private routes. The browser requests `/api/auth/me` directly from NestJS. A protected endpoint returns HTTP 401 with `SESSION_RENEWABLE` when a refresh cookie is present. This hint grants no access. The browser coordinates refresh across tabs with Web Locks where available and retries once. With no refresh cookie the guard returns `SESSION_REQUIRED`. A failed session check redirects to sign-in with an allowlisted return path. Temporary service failures offer a retry.

TanStack Query keeps validated responses in memory for the current workspace. Independent reads run together, with a 20-second freshness window and two-minute retention for inactive queries. Writes and live changes invalidate affected queries. Sign-out clears the cache and other open workspace tabs recheck their sessions. No session token is saved to browser storage by JavaScript.

Before switching hosts, sign out on the former deployment and clear its site cookies. Existing cookies cannot be cleared by the new API hostname. Users must sign back in after cutover. Keep the old hostname under your control while its cookies expire.

### Request limits

The API applies separate Redis limits by action and account identity. With [Cloudflare visitor IP verification](tunnel.md#per-visitor-rate-limits) enabled, the network limit uses the verified visitor IP. Other requests share the limit for their direct socket peer, usually Traefik in production or Next.js locally. The API ignores `X-Forwarded-For` for these limits. The origin secret authenticates the forwarding path only. Every protected request still requires an active user session.

New passwords use bcrypt with cost 12 and require at least 15 characters within bcrypt's 72-byte UTF-8 limit. Sign-in checks credentials on the API. Profile and session endpoints authorize the active account from the access cookie. Team roles remain scoped to team membership in the database. Avatar uploads accept bounded JPEG, PNG, or WebP inputs, re-encode them to WebP, and store the result in the private SeaweedFS bucket. See [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

Access JWTs expire after 15 minutes by default and their session must still be active in PostgreSQL. Refresh JWTs rotate on every use and share an absolute expiry of 30 days by default. PostgreSQL stores token digests and serializes rotations and other account session mutations using the user row. Reusing an unexpired rotated token revokes the entire family, including access from the current family. Other device sessions remain active until explicitly revoked. Password changes and resets revoke all device sessions. See [RFC 9700 refresh-token protection](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14).

Password reset requests enqueue the same response path for known and unknown addresses. The queue stores an encrypted recipient and a random job ID. The worker derives a reset credential using the job ID and the dedicated reset key, stores its digest, and delivers the link through SMTP. Credentials expire after 30 minutes and are single-use. The reset credential travels in the URL fragment and the browser removes it from the address bar after reading it. Mailpit receives local and test mail on the private Docker network. See [OWASP password reset guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).

The production composition requires independent signing and reset keys, the configured HTTPS origin, and encrypted SMTP. Run `make audit` to check the npm lockfile and `make test` to run the database, authentication, and smoke tests against isolated storage and Mailpit.
