# Dependency compatibility review

Reviewed 8 December 2026 against the lockfile on this branch. Run `npm audit` again before deployment: advisory data and available versions change.

## Remaining paths

- `sqlite3@5.1.7` brings `tar@6` and an optional `node-gyp@8` installation chain. The audit reports a critical `tar` advisory and additional high, moderate and low findings through that chain. These dependencies are involved in installing or building SQLite; an audit severity alone does not establish that the running service is exploitable.
- `sequelize@6` depends on `uuid@8`. The reported UUID issue concerns v3, v5 and v6 calls with a supplied output buffer. This application defines integer-keyed models and does not directly use UUIDs; that observation is not a full assessment of all transitive use.
- The Vue test-utils chain includes moderate findings in development dependencies. npm's proposed downgrade removed one finding in a local trial but did not clear the remaining chain.

At review time npm reported 15 findings: one critical, three high, nine moderate and two low, including development dependencies. With `npm audit --omit=dev`, 11 findings remained; SQLite's install chain can still appear in the production dependency tree.

## Public API and participant data

The current `GET /api/events/:id/registrations` route returns registration records, including names and email addresses, without authentication. The event create, update and delete routes are also public. Successful registrations log the participant's name and email address. These are code-level findings; this review did not retrieve live registration records or establish whether real participant data is present. The existing public deployment should be treated as a demo, not a service for real personal data.

Until access and data handling are addressed, use fictitious participants only and do not promote the deployed registration flow. A safer production design would authenticate and authorize event management, avoid returning email addresses to public clients, and omit personal details from logs. Decide whether participant names need to be public, then implement the agreed behavior with integration tests and an assignment-compatible rollout. Changing these routes would affect the existing application contract and deployment; no such change is included here.

## Potential impact and safer remediation

- **SQLite installation chain:** The [critical tar advisory](https://github.com/advisories/GHSA-23hp-3jrh-7fpw) concerns exhaustion of disk or CPU when a vulnerable extractor processes a malicious archive. Here the affected package is in the SQLite install/build chain; the repository review did not establish an application endpoint that accepts tar archives. Treat dependency installation and its sources as the relevant exposure, and avoid extracting untrusted archives. Monitor for a supported driver and installer update; validate clean installs, source builds and deployment in a disposable Linux/Render environment before changing the driver.
- **Sequelize / UUID:** The [UUID advisory](https://github.com/advisories/GHSA-w5hq-g745-h8pq) involves an output buffer passed to UUID v3, v5 or v6. The app does not directly use those operations, but transitive reachability has not been proven. Prefer an upstream Sequelize release with a supported fixed UUID dependency, followed by API, database and deployment tests, rather than forcing a major override.
- **Test tooling:** The remaining glob and minimatch issues are in development tooling. Malicious patterns can cause excessive processing in affected versions. Keep CI inputs trusted, avoid feeding untrusted patterns to these tools, and update through supported test-tool releases when available.

The audit reports dependency relationships, not proof of exploitability. SQLite 6, tar 7 and UUID 11 trials were useful compatibility evidence, but none establishes safe operation in the actual Render service. Do not run `npm audit fix --force` as a substitute for testing.

## Compatibility trials

All candidate upgrades below were tried only in temporary copies. They are **not included** in this branch.

- SQLite 6.0.1 passed local Node 22 API and frontend tests in an earlier trial. Sequelize 6's published [SQLite support table](https://sequelize.org/releases/) lists SQLite 5, so this is not evidence of supported or Render-compatible operation.
- Overriding `tar` to 8.1.5 and `node-gyp` to 12.4.0 removed the critical finding in a trial, but a clean SQLite source rebuild failed while extracting Node headers. Do not apply that override as-is.
- Overriding `tar` to 7.5.24 and `node-gyp` to 12.4.0 allowed a SQLite source rebuild and the tests to pass on macOS with Node 22 and 24; the audit still reported high findings. Both overrides cross declared major-version ranges and Linux/Render compatibility was not established.
- Overriding Sequelize's UUID dependency to 11.1.1 removed the UUID audit finding and passed local tests, but crosses Sequelize's declared UUID major-version range. The tests do not establish compatibility with every Sequelize code path.
- Changing Vue test-utils from 2.6.0 to 2.4.11 passed local tests and removed one moderate finding, but left the related dependency chain vulnerable. A downgrade was not adopted for that limited benefit. A scoped minimatch 11 override also passed local tests and removed one finding in a fresh trial, but crossed the declared major-version range and left other findings; it was not adopted.

## Deployment-oriented checks

Clean installation, lint, 27 API tests, 11 frontend tests and the production build passed locally on Node 22 and 24. With Node 24, a local production-mode service using a disposable database served the frontend, health check, event list and event stream; unauthenticated MCP returned 401, and a fictitious registration returned 201.

The exact review commit `98dda781b75d4822c505fe7965c4437667ebba66` passed a [manual non-deployment Ubuntu CI run](https://github.com/oliwiakmiecik22-arch/ScrollWorld/actions/runs/48093578697) on Node 22 and 24. Both jobs completed clean install, lint, tests, build and a production-mode smoke check using Render’s relative database path and a disposable database. GitHub reported no automatic runs for Campus Events' own workflow despite it being active and permitted; re-enabling it and pushing a new commit did not resolve this, and the cause remains unconfirmed. The default-branch workflow does not support manual dispatch. This review branch adds `workflow_dispatch`, which can be used after the workflow change reaches the default branch. The existing Render homepage and health endpoint returned HTTP 200 in read-only checks; they serve the existing deployment, not this review branch. Confirm the actual service's Node version and environment before merging. Render can select Node from `engines`, unless a higher-precedence service setting or version file is present; see [Render's Node version documentation](https://render.com/docs/node-version). No production database, secret or deployment was changed during these checks.
