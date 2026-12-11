# Secure demo proposal

This branch is a review prototype, not a deployment instruction. It does not change the existing Render service. The goal is to make a public portfolio demo use fictional data while keeping the original coursework mode available locally and in its existing tests.

## Proposed boundary

In production, or when `SECURE_DEMO=true` is set locally, the server requires a separate `ADMIN_API_TOKEN` of at least 32 bytes and fails to start if it is absent. Event creation, editing and deletion, and attendee-list access require that bearer token. The token must remain in a server-side secret store; it is not embedded in the frontend. The public UI hides event creation and attendee lists in this mode. This is a shared administrator credential for a controlled demo, not individual identity, role-based access or an audit trail. A real multi-user service needs an identity provider, authorization policy, token rotation, rate limiting and operational monitoring.

Public registration is disabled in secure demo mode, including through the authenticated MCP registration tool. The frontend states that registration is disabled. The demo seed uses fictional attendee names and reserved `.invalid` addresses; registration logs no longer contain names or email addresses. The destructive seed command refuses to run in secure demo mode,. Existing database records are not erased or anonymized by this change. Use a new isolated database for any demonstration, and review retention, access and prior logs separately before handling real data.

In development and the existing coursework test environment, the original routes remain available. No existing integration tests are removed or weakened. The new security tests exercise the production-style boundary and the authenticated MCP path with fictional data.

## Review before any rollout

1. Review the coursework requirements and the deliberately read-only demo experience. This branch is not ready to merge or deploy without that decision.
2. Test the branch on Linux and in a disposable Render preview with its own database and independently generated admin and MCP secrets. Do not copy production data or secrets into a preview.
3. Decide whether participant names need to be displayed at all, how real registrations will be handled, and whether a managed identity provider is appropriate. The shared demo token is not a substitute for user accounts.
4. Review the existing deployment and data with the owner. Configure any approved secrets and rollout only as a separate authorized operation; this branch changes no production settings.
