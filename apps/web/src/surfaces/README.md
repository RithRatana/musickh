# Frontend Surface Boundaries

This directory is the ownership boundary for the three independently maintained web surfaces.

- `public/`: app.musickh.com public/marketing and unauthenticated product-entry UI.
- `studio/`: studio.musickh.com authenticated customer workspace UI.
- `admin/`: admin.musickh.com privileged administration UI.
- `shared/`: narrowly scoped, host-neutral primitives with no surface-specific auth, routing, state, or business policy.

## Import policy

1. A surface may import its own modules and approved modules from `@/surfaces/shared`.
2. A surface must never import another surface.
3. Shared modules must never import a surface.
4. Existing `@/components/**`, `@/i18n/**`, and `@/lib/**` imports remain unchanged during the incremental migration. Move them only after consumer and dependency audits.
5. Do not move App Router pages or change public URLs as part of component extraction.
6. Do not move session/authentication logic across surface boundaries without dedicated security tests.

The initial folders are intentionally scaffolding. Existing route components remain in place until each move has a compatibility plan and regression coverage.
