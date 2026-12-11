# Admin Surface

Owner: `admin.musickh.com`

Contains privileged administration UI, Admin-specific layouts, providers and components. Admin session, role verification, API routing and database boundaries must remain separate from Customer equivalents.

Allowed dependencies: this surface and `@/surfaces/shared`. Never import Studio or Public surface modules. Do not migrate Admin backend technology or authentication.
