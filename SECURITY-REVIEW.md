# Backend Security Review

Review date: 2026-12-18

## Scope

This review covered the Node.js backend and administrator authentication
configuration. Findings below identify specific hardening gaps; this review
does not certify that the application cannot be compromised.

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟠 HIGH | [create-admin.js](create-admin.js) | 75-79 | Resetting an administrator password does not revoke existing authenticated sessions. A previously issued session can remain valid until it expires (up to eight hours). | 9/10 |
| 2 | 🟡 MEDIUM | [server.js](server.js) | 22-24, 188-196 | `TRUST_PROXY=1` trusts one forwarded-proxy hop. If the app is directly reachable or the proxy is misconfigured, client-supplied forwarding headers may undermine IP-based login rate limiting. | 8/10 |

## Recommended mitigations

1. Revoke authenticated sessions after an administrator password reset, or
   check a server-side session version that changes when the password resets.
2. Keep proxy trust disabled unless a reverse proxy is required. When one is
   required, trust only known proxy addresses and configure the proxy to
   overwrite forwarding headers. Use a shared persistent rate-limit store if
   the application runs in multiple instances.

## Limitations

The findings describe the reviewed code and deployment assumptions. Correct
proxy configuration, session revocation behavior, and the complete deployment
environment should be verified before exposing the service publicly.
