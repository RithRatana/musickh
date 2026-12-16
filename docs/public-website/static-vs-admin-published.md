# Static vs Admin-Published Content

## Classification

All 25 inventory pages are currently **STATIC**. Their page shells, descriptions, feature cards, safety text, CTAs, and SEO metadata are stored in application source code.

This is intentional. The existing Admin Console contains internal collection and support modules, including announcements, help articles, promotions, and community management, but the audit found no verified public CMS read path that filters content by published status and serves it to these public pages.

## Existing Admin capabilities

| Admin area | Existing capability | Public publishing status |
|---|---|---|
| `/admin/support/announcements` | Internal announcement collection | NOT IMPLEMENTED for public website |
| `/admin/support/help-center` | Internal help/article collection boundary | NOT IMPLEMENTED for public website |
| `/admin/support/community` | Community moderation/public-track oversight boundary | NOT IMPLEMENTED for public website |
| Admin extended collections | Namespaces include announcements and help articles | NOT IMPLEMENTED as a public published API |

No page is marked ADMIN-PUBLISHED merely because an Admin module exists. Draft filtering, preview, publish/unpublish, public serialization, and cache invalidation were not verified for these routes.

## Required future CMS contract

If CMS publishing is added later, it must provide draft, preview, publish, unpublish, timestamps, RBAC enforcement, and public responses containing only published records. That work is outside this Navbar/public inventory scope and must not introduce a database migration here.
