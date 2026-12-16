# Studio Database Audit

Existing SQLAlchemy models cover users, profiles, projects, uploads/generated files, songs, generation/conversion/separation jobs, stems, credits and credit transactions, plans, subscriptions, payments, notifications, audit logs, voice models, and navigation versions/items.

Existing ownership boundaries use `user_id` filters and foreign keys. Credit mutations occur in the backend credit service; the frontend only reads balances and transactions.

Missing or not evidenced in the current schema/API for the requested specification:

- Playlist and playlist-item tables
- Dedicated playback-history table/API
- Lyrics drafts/version history
- Customer invoices/payment-method management
- Connected-account management beyond OAuth status/start flows
- Account deletion request workflow

No migration was created because adding these entities requires approved backend contracts and workflow design. The existing database was not reset or modified.
