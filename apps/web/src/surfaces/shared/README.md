# Shared Frontend Primitives

Only place host-neutral, surface-agnostic primitives here. Examples may include pure formatting functions, generic accessible primitives and design tokens.

Do not place authentication, session handling, route decisions, API clients with surface-specific credentials, business workflows, PlayerProvider, Admin navigation, Studio workspace state, or surface-specific theme policy here.

Shared modules must not import from `public/`, `studio/`, or `admin/`.
