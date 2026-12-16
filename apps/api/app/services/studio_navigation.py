"""Authoritative database-driven Studio Navigation service with versioning, RBAC, and audit logging."""

from __future__ import annotations

import re
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

from fastapi import HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.all_models import AuditLog, User
from app.models.studio_navigation_models import StudioNavigationItem, StudioNavigationVersion
from app.services.control_plane import effective_tool_availability, get_control_plane_state

VALID_STATUSES = ("ACTIVE", "COMING_SOON", "BETA", "MAINTENANCE", "DISABLED")
VALID_VISIBILITY_SCOPES = ("authenticated", "role", "plan", "feature")
ALLOWED_EXTERNAL_HOSTS = ("musickh.com", "app.musickh.com", "studio.musickh.com", "docs.musickh.com", "support.musickh.com")

ALLOWED_ICONS = (
    "LayoutDashboard",
    "Home",
    "Sparkles",
    "FileText",
    "Music2",
    "AudioLines",
    "Repeat",
    "Image",
    "Disc3",
    "FolderKanban",
    "Heart",
    "History",
    "ListMusic",
    "Coins",
    "CreditCard",
    "Settings",
    "Mic2",
    "AudioWaveform",
    "Sliders",
    "Wand2",
    "Compass",
    "Radio",
    "Layers",
    "Headphones",
    "HelpCircle",
    "ExternalLink",
)

STATUS_LABELS: Dict[str, Dict[str, str]] = {
    "ACTIVE": {"en": "Active", "km": "សកម្ម"},
    "COMING_SOON": {"en": "Coming Soon", "km": "ឆាប់ៗនេះ"},
    "BETA": {"en": "Beta", "km": "សាកល្បង"},
    "MAINTENANCE": {"en": "Maintenance", "km": "កំពុងថែទាំ"},
    "DISABLED": {"en": "Disabled", "km": "បានបិទ"},
}

MENU_KEY_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{1,98}$")

# Simple in-process cache for published runtime navigation (invalidated on publish/rollback)
_PUBLISHED_CACHE: Dict[str, Any] = {"version": None, "snapshot": None, "expires_at": 0.0}
_CACHE_TTL_SECONDS = 30.0


def invalidate_navigation_cache() -> None:
    _PUBLISHED_CACHE["version"] = None
    _PUBLISHED_CACHE["snapshot"] = None
    _PUBLISHED_CACHE["expires_at"] = 0.0


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _validate_route(route_path: Optional[str], is_external: bool) -> Optional[str]:
    if route_path is None:
        return None
    cleaned = route_path.strip()
    if not cleaned:
        return None
    lower = cleaned.lower()
    if "javascript:" in lower or "data:" in lower or ".." in cleaned:
        raise ValueError("Route path contains unsafe characters or scheme.")
    if is_external:
        parsed = urlparse(cleaned)
        if parsed.scheme != "https" or not parsed.hostname:
            raise ValueError("External URLs must use https:// with a valid hostname.")
        host = parsed.hostname.lower()
        if not any(host == allowed or host.endswith(f".{allowed}") for allowed in ALLOWED_EXTERNAL_HOSTS):
            raise ValueError(f"External host '{host}' is not on the approved external domains allowlist.")
        return cleaned
    if not cleaned.startswith("/") or cleaned.startswith("//"):
        raise ValueError("Internal routes must start with a single '/'.")
    return cleaned


class NavItemCreateRequest(BaseModel):
    menu_key: str = Field(..., min_length=2, max_length=100)
    parent_id: Optional[str] = None
    label_en: str = Field(..., min_length=1, max_length=120)
    label_km: str = Field(..., min_length=1, max_length=160)
    description_en: str = Field(default="", max_length=500)
    description_km: str = Field(default="", max_length=500)
    icon: str = Field(default="LayoutDashboard", max_length=64)
    route_path: Optional[str] = Field(default=None, max_length=255)
    is_external: bool = False
    display_order: int = Field(default=0, ge=0, le=10000)
    is_visible: bool = True
    visibility_scope: str = Field(default="authenticated")
    status: str = Field(default="ACTIVE")
    required_feature_key: Optional[str] = Field(default=None, max_length=100)
    required_permission: Optional[str] = Field(default=None, max_length=100)
    required_plan: Optional[str] = Field(default=None, max_length=64)
    allowed_roles: List[str] = Field(default_factory=lambda: ["user", "admin"])

    @field_validator("menu_key")
    @classmethod
    def check_menu_key(cls, v: str) -> str:
        val = v.strip().lower()
        if not MENU_KEY_RE.match(val):
            raise ValueError("menu_key must be lowercase alphanumeric with hyphens/underscores (2-99 chars).")
        return val

    @field_validator("status")
    @classmethod
    def check_status(cls, v: str) -> str:
        val = v.strip().upper()
        if val not in VALID_STATUSES:
            raise ValueError(f"Invalid status. Must be one of: {', '.join(VALID_STATUSES)}")
        return val

    @field_validator("visibility_scope")
    @classmethod
    def check_scope(cls, v: str) -> str:
        val = v.strip().lower()
        if val not in VALID_VISIBILITY_SCOPES:
            raise ValueError(f"Invalid visibility_scope. Must be one of: {', '.join(VALID_VISIBILITY_SCOPES)}")
        return val

    @field_validator("icon")
    @classmethod
    def check_icon(cls, v: str) -> str:
        val = v.strip()
        if val not in ALLOWED_ICONS:
            raise ValueError(f"Unsupported icon '{val}'. Choose an approved Lucide icon identifier.")
        return val


class NavItemUpdateRequest(BaseModel):
    parent_id: Optional[str] = None
    label_en: Optional[str] = Field(default=None, min_length=1, max_length=120)
    label_km: Optional[str] = Field(default=None, min_length=1, max_length=160)
    description_en: Optional[str] = Field(default=None, max_length=500)
    description_km: Optional[str] = Field(default=None, max_length=500)
    icon: Optional[str] = Field(default=None, max_length=64)
    route_path: Optional[str] = Field(default=None, max_length=255)
    is_external: Optional[bool] = None
    display_order: Optional[int] = Field(default=None, ge=0, le=10000)
    is_visible: Optional[bool] = None
    visibility_scope: Optional[str] = None
    status: Optional[str] = None
    required_feature_key: Optional[str] = Field(default=None, max_length=100)
    required_permission: Optional[str] = Field(default=None, max_length=100)
    required_plan: Optional[str] = Field(default=None, max_length=64)
    allowed_roles: Optional[List[str]] = None

    @field_validator("status")
    @classmethod
    def check_status(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        val = v.strip().upper()
        if val not in VALID_STATUSES:
            raise ValueError(f"Invalid status. Must be one of: {', '.join(VALID_STATUSES)}")
        return val

    @field_validator("visibility_scope")
    @classmethod
    def check_scope(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        val = v.strip().lower()
        if val not in VALID_VISIBILITY_SCOPES:
            raise ValueError(f"Invalid visibility_scope. Must be one of: {', '.join(VALID_VISIBILITY_SCOPES)}")
        return val

    @field_validator("icon")
    @classmethod
    def check_icon(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        val = v.strip()
        if val not in ALLOWED_ICONS:
            raise ValueError(f"Unsupported icon '{val}'. Choose an approved Lucide icon identifier.")
        return val


class NavStatusUpdateRequest(BaseModel):
    status: str

    @field_validator("status")
    @classmethod
    def check_status(cls, v: str) -> str:
        val = v.strip().upper()
        if val not in VALID_STATUSES:
            raise ValueError(f"Invalid status. Must be one of: {', '.join(VALID_STATUSES)}")
        return val


class NavVisibilityUpdateRequest(BaseModel):
    is_visible: bool
    visibility_scope: Optional[str] = None
    allowed_roles: Optional[List[str]] = None
    required_plan: Optional[str] = None
    required_feature_key: Optional[str] = None


class NavReorderEntry(BaseModel):
    id: str
    parent_id: Optional[str] = None
    display_order: int = Field(..., ge=0, le=10000)


class NavReorderRequest(BaseModel):
    items: List[NavReorderEntry] = Field(..., min_length=1, max_length=200)


class NavPublishRequest(BaseModel):
    change_summary: str = Field(default="Published Studio navigation updates", min_length=3, max_length=400)


def _default_seed_spec() -> List[Dict[str, Any]]:
    """Canonical 7 main menus + 10 submenu items for MusicKH AI Studio."""
    return [
        {
            "menu_key": "home",
            "label_en": "Home",
            "label_km": "ទំព័រដើម",
            "description_en": "Studio Dashboard",
            "description_km": "ផ្ទាំងគ្រប់គ្រងស្ទូឌីយោ",
            "icon": "LayoutDashboard",
            "route_path": "/dashboard",
            "display_order": 10,
            "status": "ACTIVE",
            "children": [],
        },
        {
            "menu_key": "create_music",
            "label_en": "Create Music",
            "label_km": "បង្កើតតន្ត្រី",
            "description_en": "AI Music Creation Suite",
            "description_km": "ឧបករណ៍បង្កើតតន្ត្រី AI",
            "icon": "Sparkles",
            "route_path": None,
            "display_order": 20,
            "status": "ACTIVE",
            "children": [
                {
                    "menu_key": "ai_music_generator",
                    "label_en": "AI Music Generator",
                    "label_km": "បង្កើតតន្ត្រី AI",
                    "description_en": "Generate full tracks from prompts and styles",
                    "description_km": "បង្កើតបទចម្រៀងពេញលេញពីការពណ៌នា និងស្ទីល",
                    "icon": "Sparkles",
                    "route_path": "/create",
                    "display_order": 10,
                    "status": "COMING_SOON",
                    "required_feature_key": "ai_music_generator",
                },
                {
                    "menu_key": "lyrics_to_song",
                    "label_en": "Lyrics to Song",
                    "label_km": "ទំនុកច្រៀងទៅជាបទចម្រៀង",
                    "description_en": "Turn structured Khmer or English lyrics into music",
                    "description_km": "បម្លែងទំនុកច្រៀងខ្មែរ ឬអង់គ្លេសទៅជាបទចម្រៀង",
                    "icon": "FileText",
                    "route_path": "/dashboard/lyrics-studio",
                    "display_order": 20,
                    "status": "ACTIVE",
                    "required_feature_key": "lyrics_to_song",
                },
                {
                    "menu_key": "instrumental_generator",
                    "label_en": "Instrumental Generator",
                    "label_km": "បង្កើតភ្លេងសុទ្ធ",
                    "description_en": "Create vocal-free instrumentals and backing beats",
                    "description_km": "បង្កើតភ្លេងសុទ្ធដោយគ្មានសំឡេងច្រៀង",
                    "icon": "Music2",
                    "route_path": "/create?mode=instrumental",
                    "display_order": 30,
                    "status": "ACTIVE",
                    "required_feature_key": "instrumental_generator",
                },
                {
                    "menu_key": "song_extension",
                    "label_en": "Song Extension",
                    "label_km": "ពង្រីកបទចម្រៀង",
                    "description_en": "Extend an existing AI track seamlessly",
                    "description_km": "ពង្រីកប្រវែងបទចម្រៀងដែលមានស្រាប់",
                    "icon": "AudioLines",
                    "route_path": "/song-extension",
                    "display_order": 40,
                    "status": "COMING_SOON",
                    "required_feature_key": "song_extension",
                },
                {
                    "menu_key": "music_remix",
                    "label_en": "Music Remix",
                    "label_km": "រីមិចតន្ត្រី",
                    "description_en": "Reimagine tracks in new genres and tempos",
                    "description_km": "បង្កើតរីមិចបទចម្រៀងតាមស្ទីលថ្មី",
                    "icon": "Repeat",
                    "route_path": "/music-remix",
                    "display_order": 50,
                    "status": "COMING_SOON",
                    "required_feature_key": "music_remix",
                },
                {
                    "menu_key": "ai_cover_generator",
                    "label_en": "AI Cover Generator",
                    "label_km": "បង្កើតគម្រប AI",
                    "description_en": "Create album cover artwork for your songs",
                    "description_km": "បង្កើតរូបគម្របអាល់ប៊ុមសម្រាប់បទចម្រៀង",
                    "icon": "Image",
                    "route_path": "/dashboard/cover-art-studio",
                    "display_order": 60,
                    "status": "COMING_SOON",
                    "required_feature_key": "ai_cover_generator",
                },
            ],
        },
        {
            "menu_key": "my_music",
            "label_en": "My Music",
            "label_km": "តន្ត្រីរបស់ខ្ញុំ",
            "description_en": "Your library, projects, favorites, and listening history",
            "description_km": "បណ្ណាល័យ គម្រោង បទចូលចិត្ត និងប្រវត្តិស្តាប់",
            "icon": "Disc3",
            "route_path": None,
            "display_order": 30,
            "status": "ACTIVE",
            "children": [
                {
                    "menu_key": "all_songs",
                    "label_en": "All Songs",
                    "label_km": "បទចម្រៀងទាំងអស់",
                    "description_en": "Browse and play all your generated tracks",
                    "description_km": "រុករក និងស្តាប់បទចម្រៀងទាំងអស់របស់អ្នក",
                    "icon": "Disc3",
                    "route_path": "/library",
                    "display_order": 10,
                    "status": "ACTIVE",
                },
                {
                    "menu_key": "projects",
                    "label_en": "Projects",
                    "label_km": "គម្រោង",
                    "description_en": "Organize songs into creative projects",
                    "description_km": "រៀបចំបទចម្រៀងតាមគម្រោង",
                    "icon": "FolderKanban",
                    "route_path": "/projects",
                    "display_order": 20,
                    "status": "ACTIVE",
                },
                {
                    "menu_key": "favorites",
                    "label_en": "Favorites",
                    "label_km": "ចូលចិត្ត",
                    "description_en": "Quick access to your starred tracks",
                    "description_km": "បទចម្រៀងដែលអ្នកបានដាក់ផ្កាយចូលចិត្ត",
                    "icon": "Heart",
                    "route_path": "/library?filter=favorites",
                    "display_order": 30,
                    "status": "ACTIVE",
                },
                {
                    "menu_key": "recently_played",
                    "label_en": "Recently Played",
                    "label_km": "ទើបលេងថ្មីៗ",
                    "description_en": "Recent generation and listening activity",
                    "description_km": "សកម្មភាពបង្កើត និងស្តាប់ថ្មីៗ",
                    "icon": "History",
                    "route_path": "/history",
                    "display_order": 40,
                    "status": "ACTIVE",
                },
            ],
        },
        {
            "menu_key": "my_playlists",
            "label_en": "My Playlists",
            "label_km": "បញ្ជីចាក់របស់ខ្ញុំ",
            "description_en": "Curate custom playlists from your creations",
            "description_km": "បង្កើត និងរៀបចំបញ្ជីចាក់ផ្ទាល់ខ្លួន",
            "icon": "ListMusic",
            "route_path": "/playlists",
            "display_order": 40,
            "status": "COMING_SOON",
            "required_feature_key": "my_playlists",
            "children": [],
        },
        {
            "menu_key": "credits_usage",
            "label_en": "Credits & Usage",
            "label_km": "ក្រេឌីត និងការប្រើប្រាស់",
            "description_en": "Inspect credit balance and consumption history",
            "description_km": "ពិនិត្យសមតុល្យក្រេឌីត និងប្រវត្តិប្រើប្រាស់",
            "icon": "Coins",
            "route_path": "/credits",
            "display_order": 50,
            "status": "ACTIVE",
            "children": [],
        },
        {
            "menu_key": "subscription",
            "label_en": "Subscription",
            "label_km": "ការជាវគម្រោង",
            "description_en": "Manage your MusicKH AI plan and billing",
            "description_km": "គ្រប់គ្រងគម្រោងជាវ MusicKH AI របស់អ្នក",
            "icon": "CreditCard",
            "route_path": "/subscription",
            "display_order": 60,
            "status": "ACTIVE",
            "children": [],
        },
        {
            "menu_key": "settings",
            "label_en": "Settings",
            "label_km": "ការកំណត់",
            "description_en": "Preferences, language, and account settings",
            "description_km": "ចំណូលចិត្ត ភាសា និងការកំណត់គណនី",
            "icon": "Settings",
            "route_path": "/settings",
            "display_order": 70,
            "status": "ACTIVE",
            "children": [],
        },
    ]


def serialize_item(item: StudioNavigationItem) -> Dict[str, Any]:
    return {
        "id": str(item.id),
        "menu_key": item.menu_key,
        "parent_id": str(item.parent_id) if item.parent_id else None,
        "label_en": item.label_en,
        "label_km": item.label_km,
        "description_en": item.description_en or "",
        "description_km": item.description_km or "",
        "icon": item.icon,
        "route_path": item.route_path,
        "is_external": bool(item.is_external),
        "display_order": int(item.display_order),
        "is_visible": bool(item.is_visible),
        "visibility_scope": item.visibility_scope,
        "status": item.status,
        "required_feature_key": item.required_feature_key,
        "required_permission": item.required_permission,
        "required_plan": item.required_plan,
        "allowed_roles": list(item.allowed_roles or ["user", "admin"]),
        "is_archived": bool(item.is_archived),
        "created_by": str(item.created_by) if item.created_by else None,
        "updated_by": str(item.updated_by) if item.updated_by else None,
        "created_at": item.created_at.isoformat() if item.created_at else None,
        "updated_at": item.updated_at.isoformat() if item.updated_at else None,
    }


def build_tree(flat_items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    by_id: Dict[str, Dict[str, Any]] = {}
    for row in flat_items:
        node = dict(row)
        node["children"] = []
        by_id[node["id"]] = node

    roots: List[Dict[str, Any]] = []
    for node in sorted(by_id.values(), key=lambda x: (x["display_order"], x["menu_key"])):
        pid = node.get("parent_id")
        if pid and pid in by_id:
            by_id[pid]["children"].append(node)
        else:
            roots.append(node)

    for root in roots:
        root["children"].sort(key=lambda x: (x["display_order"], x["menu_key"]))
    roots.sort(key=lambda x: (x["display_order"], x["menu_key"]))
    return roots


def _record_audit(
    db: Session,
    admin: User,
    action: str,
    target_id: str,
    details: Dict[str, Any],
) -> None:
    db.add(
        AuditLog(
            actor_user_id=admin.id,
            action=action,
            target_type="studio_navigation",
            target_id=target_id,
            details_json=details,
        )
    )


def ensure_navigation_seeded(db: Session) -> None:
    existing = db.scalar(select(StudioNavigationItem.id).limit(1))
    if existing is not None:
        return

    now = _utcnow()
    created_items: List[StudioNavigationItem] = []

    for spec in _default_seed_spec():
        parent_id = uuid.uuid4()
        parent = StudioNavigationItem(
            id=parent_id,
            menu_key=spec["menu_key"],
            parent_id=None,
            label_en=spec["label_en"],
            label_km=spec["label_km"],
            description_en=spec.get("description_en", ""),
            description_km=spec.get("description_km", ""),
            icon=spec["icon"],
            route_path=spec.get("route_path"),
            is_external=False,
            display_order=spec["display_order"],
            is_visible=True,
            visibility_scope="authenticated",
            status=spec["status"],
            required_feature_key=spec.get("required_feature_key"),
            allowed_roles=["user", "admin"],
            is_archived=False,
            created_at=now,
            updated_at=now,
        )
        db.add(parent)
        created_items.append(parent)

        for child_spec in spec.get("children", []):
            child = StudioNavigationItem(
                id=uuid.uuid4(),
                menu_key=child_spec["menu_key"],
                parent_id=parent_id,
                label_en=child_spec["label_en"],
                label_km=child_spec["label_km"],
                description_en=child_spec.get("description_en", ""),
                description_km=child_spec.get("description_km", ""),
                icon=child_spec["icon"],
                route_path=child_spec.get("route_path"),
                is_external=False,
                display_order=child_spec["display_order"],
                is_visible=True,
                visibility_scope="authenticated",
                status=child_spec["status"],
                required_feature_key=child_spec.get("required_feature_key"),
                allowed_roles=["user", "admin"],
                is_archived=False,
                created_at=now,
                updated_at=now,
            )
            db.add(child)
            created_items.append(child)

    db.flush()

    snapshot = [serialize_item(item) for item in created_items]
    ver = StudioNavigationVersion(
        id=uuid.uuid4(),
        version=1,
        is_published=True,
        snapshot_json=snapshot,
        change_summary="Initial default 7-menu Studio navigation seed",
        published_by=None,
        created_at=now,
    )
    db.add(ver)
    db.commit()
    invalidate_navigation_cache()


def _assert_valid_parent(
    db: Session,
    item_id: Optional[uuid.UUID],
    parent_id_str: Optional[str],
) -> Optional[uuid.UUID]:
    if not parent_id_str:
        return None
    try:
        parent_uuid = uuid.UUID(parent_id_str)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Invalid parent_id UUID.") from exc

    if item_id and parent_uuid == item_id:
        raise HTTPException(status_code=422, detail="A navigation item cannot be its own parent.")

    parent = db.scalar(select(StudioNavigationItem).where(StudioNavigationItem.id == parent_uuid))
    if not parent or parent.is_archived:
        raise HTTPException(status_code=404, detail="Selected parent menu does not exist.")

    # Enforce maximum depth of 2 (Main Menu -> Submenu) and detect cycles
    if parent.parent_id is not None:
        raise HTTPException(
            status_code=422,
            detail="Maximum navigation depth is 2 levels (Main Menu → Submenu). Cannot nest under a submenu.",
        )

    # If this item already has children, it cannot become a child itself
    if item_id:
        has_children = db.scalar(
            select(StudioNavigationItem.id)
            .where(StudioNavigationItem.parent_id == item_id, StudioNavigationItem.is_archived.is_(False))
            .limit(1)
        )
        if has_children is not None:
            raise HTTPException(
                status_code=422,
                detail="Cannot nest a menu that already contains submenu items.",
            )

    return parent_uuid


def _filter_items_for_studio(
    flat_items: List[Dict[str, Any]],
    *,
    user_role: str = "user",
    user_plan: str = "free",
) -> List[Dict[str, Any]]:
    """Filter items for authenticated Studio users. Never expose DISABLED, archived, or hidden items."""
    allowed_flat: List[Dict[str, Any]] = []
    for item in flat_items:
        if item.get("is_archived"):
            continue
        if not item.get("is_visible", True):
            continue
        if item.get("status") == "DISABLED":
            continue

        scope = item.get("visibility_scope", "authenticated")
        if scope == "role":
            roles = [r.lower() for r in (item.get("allowed_roles") or [])]
            if roles and user_role.lower() not in roles:
                continue
        elif scope == "plan":
            req_plan = (item.get("required_plan") or "").strip().lower()
            if req_plan and req_plan != "free" and user_plan.lower() != req_plan and user_role.lower() != "admin":
                continue

        # Attach localized status indicator metadata
        st = item.get("status", "ACTIVE")
        enriched = dict(item)
        enriched["status_label_en"] = STATUS_LABELS.get(st, STATUS_LABELS["ACTIVE"])["en"]
        enriched["status_label_km"] = STATUS_LABELS.get(st, STATUS_LABELS["ACTIVE"])["km"]
        enriched["clickable"] = st in ("ACTIVE", "BETA")
        allowed_flat.append(enriched)

    return build_tree(allowed_flat)


def get_published_snapshot(db: Session) -> Tuple[int, List[Dict[str, Any]], Optional[str]]:
    ensure_navigation_seeded(db)
    now_mono = time.monotonic()
    if _PUBLISHED_CACHE["snapshot"] is not None and now_mono < _PUBLISHED_CACHE["expires_at"]:
        return _PUBLISHED_CACHE["version"], _PUBLISHED_CACHE["snapshot"], _PUBLISHED_CACHE.get("published_at")

    latest = db.scalar(
        select(StudioNavigationVersion)
        .where(StudioNavigationVersion.is_published.is_(True))
        .order_by(desc(StudioNavigationVersion.version))
        .limit(1)
    )
    if latest and isinstance(latest.snapshot_json, list):
        pub_at = latest.created_at.isoformat() if latest.created_at else None
        _PUBLISHED_CACHE["version"] = latest.version
        _PUBLISHED_CACHE["snapshot"] = latest.snapshot_json
        _PUBLISHED_CACHE["published_at"] = pub_at
        _PUBLISHED_CACHE["expires_at"] = now_mono + _CACHE_TTL_SECONDS
        return latest.version, latest.snapshot_json, pub_at

    # Fallback: read current non-archived rows
    rows = db.scalars(
        select(StudioNavigationItem)
        .where(StudioNavigationItem.is_archived.is_(False))
        .order_by(StudioNavigationItem.display_order, StudioNavigationItem.menu_key)
    ).all()
    snap = [serialize_item(r) for r in rows]
    return 1, snap, None


def get_studio_runtime_navigation(db: Session, user: User) -> Dict[str, Any]:
    version, snapshot, published_at = get_published_snapshot(db)
    user_plan = getattr(user, "plan_tier", None) or "free"
    tree = _filter_items_for_studio(snapshot, user_role=user.role, user_plan=user_plan)
    return {
        "version": version,
        "published_at": published_at,
        "status_labels": STATUS_LABELS,
        "items": tree,
    }


def check_studio_route_access(db: Session, route_path: str, user: User) -> Dict[str, Any]:
    """Server-side route check so users cannot bypass COMING_SOON / MAINTENANCE / DISABLED via URL."""
    _, snapshot, _ = get_published_snapshot(db)
    normalized = route_path.strip().split("?")[0].rstrip("/") or "/"

    canonical_tool_by_route = {
        "/create": "ai_music_generator",
        "/dashboard/lyrics-studio": "ai_lyrics_generator",
        "/dashboard/voice-studio": "ai_voice_studio",
        "/dashboard/voice-studio/song-conversion": "ai_voice_studio",
        "/dashboard/song-conversion": "ai_voice_studio",
        "/dashboard/voice-conversion": "ai_voice_studio",
        "/dashboard/cover-art-studio": "ai_cover_generator",
        "/studio/cover": "ai_cover_generator",
        "/studio/lyrics": "ai_lyrics_generator",
        "/studio/audio-tools": "ai_audio_tools",
        "/separation": "ai_audio_tools",
        "/dashboard/audio-enhancement": "ai_audio_tools",
        "/convert-audio": "ai_audio_tools",
    }
    canonical_tool = canonical_tool_by_route.get(normalized)
    if canonical_tool:
        control_tool = {"ai_lyrics_generator": "lyrics_generator", "ai_voice_studio": "voice_conversion", "ai_cover_generator": "music_cover_generator", "ai_audio_tools": "vocal_separation"}.get(canonical_tool, canonical_tool)
        tool_cfg = (get_control_plane_state(db)["config"].get("tools") or {}).get(control_tool, {})
        availability = effective_tool_availability(tool_cfg)
        labels = {
            "ai_music_generator": ("AI Music Generator", "បង្កើតតន្ត្រី AI"),
            "ai_lyrics_generator": ("AI Lyrics Generator", "បង្កើតទំនុកច្រៀង AI"),
            "ai_voice_studio": ("AI Voice Studio", "ស្ទូឌីយោសំឡេង AI"),
            "ai_cover_generator": ("AI Cover Generator", "បង្កើតគម្រប AI"),
            "ai_audio_tools": ("AI Audio Tools", "ឧបករណ៍សំឡេង AI"),
        }
        label_en, label_km = labels[canonical_tool]
        if tool_cfg.get("maintenance"):
            message = str(tool_cfg.get("maintenance_message") or "").strip()
            return {
                "allowed": False,
                "status": "MAINTENANCE",
                "menu_key": canonical_tool,
                "label_en": label_en,
                "label_km": label_km,
                "reason": message or "This feature is temporarily undergoing maintenance.",
            }
        if availability == "coming_soon":
            return {"allowed": False, "status": "COMING_SOON", "menu_key": canonical_tool, "label_en": label_en, "label_km": label_km, "reason": "This feature is marked Coming Soon and is not yet available."}
        if availability == "disabled" or (availability is None and not tool_cfg.get("enabled", True)):
            return {"allowed": False, "status": "DISABLED", "menu_key": canonical_tool, "label_en": label_en, "label_km": label_km, "reason": "This feature is currently disabled by platform administrators."}

    matched: Optional[Dict[str, Any]] = None
    for item in snapshot:
        r = (item.get("route_path") or "").strip()
        if not r:
            continue
        base_r = r.split("?")[0].rstrip("/") or "/"
        if r == route_path.strip() or base_r == normalized:
            matched = item
            break

    if not matched:
        return {"allowed": True, "status": "ACTIVE", "menu_key": None, "reason": None}

    st = matched.get("status", "ACTIVE")
    if matched.get("is_archived") or not matched.get("is_visible", True) or st == "DISABLED":
        return {
            "allowed": False,
            "status": "DISABLED",
            "menu_key": matched["menu_key"],
            "label_en": matched["label_en"],
            "label_km": matched["label_km"],
            "reason": "This feature is currently disabled by platform administrators.",
        }
    if st == "COMING_SOON":
        return {
            "allowed": False,
            "status": "COMING_SOON",
            "menu_key": matched["menu_key"],
            "label_en": matched["label_en"],
            "label_km": matched["label_km"],
            "reason": "This feature is marked Coming Soon and is not yet available.",
        }
    if st == "MAINTENANCE":
        return {
            "allowed": False,
            "status": "MAINTENANCE",
            "menu_key": matched["menu_key"],
            "label_en": matched["label_en"],
            "label_km": matched["label_km"],
            "reason": "This feature is temporarily undergoing maintenance.",
        }
    return {
        "allowed": True,
        "status": st,
        "menu_key": matched["menu_key"],
        "label_en": matched["label_en"],
        "label_km": matched["label_km"],
        "reason": None,
    }


def assert_studio_feature_accessible(db: Session, feature_key: str, user: User) -> None:
    """Backend enforcement guard: blocks API execution if feature is DISABLED, COMING_SOON, or MAINTENANCE."""
    # Preserve the existing navigation maintenance contract when an Admin has
    # explicitly put a route into maintenance, even if its tool policy is also
    # unavailable.
    _, current_snapshot, _ = get_published_snapshot(db)
    for item in current_snapshot:
        if item.get("required_feature_key") == feature_key or item.get("menu_key") == feature_key:
            if item.get("status") == "MAINTENANCE":
                raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=f"Feature '{feature_key}' is currently under maintenance.")

    canonical_feature = {
        "ai_music_generator": "ai_music_generator",
        "instrumental_generator": "ai_music_generator",
        "lyrics_to_song": "ai_lyrics_generator",
        "ai_cover_generator": "ai_cover_generator",
        "voice_studio": "ai_voice_studio",
        "audio_tools": "ai_audio_tools",
        "vocal_separator": "ai_audio_tools",
    }.get(feature_key)
    if canonical_feature:
        control_tool = {"ai_lyrics_generator": "lyrics_generator", "ai_voice_studio": "voice_conversion", "ai_cover_generator": "music_cover_generator", "ai_audio_tools": "vocal_separation"}.get(canonical_feature, canonical_feature)
        tool_cfg = (get_control_plane_state(db)["config"].get("tools") or {}).get(control_tool, {})
        availability = effective_tool_availability(tool_cfg)
        if tool_cfg.get("maintenance"):
            message = str(tool_cfg.get("maintenance_message") or "").strip()
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=message or f"Feature '{feature_key}' is currently under maintenance.",
            )
        if availability == "coming_soon":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Feature '{feature_key}' is marked Coming Soon and cannot be invoked yet.")
        if availability == "disabled" or (availability is None and not tool_cfg.get("enabled", True)):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Feature '{feature_key}' is currently disabled by administrators.")

    _, snapshot, _ = get_published_snapshot(db)
    for item in snapshot:
        if item.get("required_feature_key") == feature_key or item.get("menu_key") == feature_key:
            st = item.get("status", "ACTIVE")
            if item.get("is_archived") or not item.get("is_visible", True) or st == "DISABLED":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Feature '{feature_key}' is currently disabled by administrators.",
                )
            if st == "COMING_SOON":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Feature '{feature_key}' is marked Coming Soon and cannot be invoked yet.",
                )
            if st == "MAINTENANCE":
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail=f"Feature '{feature_key}' is currently under maintenance.",
                )
            return


def get_admin_navigation_state(db: Session, include_archived: bool = False) -> Dict[str, Any]:
    ensure_navigation_seeded(db)
    stmt = select(StudioNavigationItem).order_by(StudioNavigationItem.display_order, StudioNavigationItem.menu_key)
    if not include_archived:
        stmt = stmt.where(StudioNavigationItem.is_archived.is_(False))
    rows = db.scalars(stmt).all()
    flat = [serialize_item(r) for r in rows]

    versions = db.scalars(
        select(StudioNavigationVersion).order_by(desc(StudioNavigationVersion.version)).limit(20)
    ).all()
    published_ver = next((v for v in versions if v.is_published), None)

    has_unpublished_changes = False
    if published_ver and isinstance(published_ver.snapshot_json, list):
        active_flat = [x for x in flat if not x["is_archived"]]
        comparable_fields = (
            "id", "menu_key", "parent_id", "label_en", "label_km",
            "description_en", "description_km", "icon", "route_path",
            "is_external", "display_order", "is_visible", "visibility_scope",
            "status", "required_feature_key", "required_permission", "required_plan",
            "allowed_roles", "is_archived",
        )
        draft_sig = [{k: row.get(k) for k in comparable_fields} for row in active_flat]
        pub_sig = [{k: row.get(k) for k in comparable_fields} for row in published_ver.snapshot_json if not row.get("is_archived")]
        has_unpublished_changes = draft_sig != pub_sig

    return {
        "published_version": published_ver.version if published_ver else 0,
        "published_at": published_ver.created_at.isoformat() if published_ver else None,
        "has_unpublished_changes": has_unpublished_changes,
        "items": flat,
        "tree": build_tree([x for x in flat if not x["is_archived"]]),
        "allowed_icons": list(ALLOWED_ICONS),
        "valid_statuses": list(VALID_STATUSES),
        "valid_visibility_scopes": list(VALID_VISIBILITY_SCOPES),
        "status_labels": STATUS_LABELS,
        "versions": [
            {
                "version": v.version,
                "is_published": v.is_published,
                "change_summary": v.change_summary,
                "published_by": str(v.published_by) if v.published_by else None,
                "created_at": v.created_at.isoformat() if v.created_at else None,
                "item_count": len(v.snapshot_json) if isinstance(v.snapshot_json, list) else 0,
            }
            for v in versions
        ],
    }


def preview_draft_navigation(db: Session, role: str = "user", plan: str = "free") -> Dict[str, Any]:
    ensure_navigation_seeded(db)
    rows = db.scalars(
        select(StudioNavigationItem)
        .where(StudioNavigationItem.is_archived.is_(False))
        .order_by(StudioNavigationItem.display_order, StudioNavigationItem.menu_key)
    ).all()
    flat = [serialize_item(r) for r in rows]
    return {
        "simulated_role": role,
        "simulated_plan": plan,
        "status_labels": STATUS_LABELS,
        "items": _filter_items_for_studio(flat, user_role=role, user_plan=plan),
    }


def create_navigation_item(db: Session, admin: User, payload: NavItemCreateRequest) -> Dict[str, Any]:
    ensure_navigation_seeded(db)
    existing = db.scalar(select(StudioNavigationItem).where(StudioNavigationItem.menu_key == payload.menu_key))
    if existing:
        raise HTTPException(status_code=409, detail=f"A navigation item with key '{payload.menu_key}' already exists.")

    try:
        validated_route = _validate_route(payload.route_path, payload.is_external)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    parent_uuid = _assert_valid_parent(db, None, payload.parent_id)

    now = _utcnow()
    item = StudioNavigationItem(
        id=uuid.uuid4(),
        menu_key=payload.menu_key,
        parent_id=parent_uuid,
        label_en=payload.label_en.strip(),
        label_km=payload.label_km.strip(),
        description_en=payload.description_en.strip(),
        description_km=payload.description_km.strip(),
        icon=payload.icon,
        route_path=validated_route,
        is_external=payload.is_external,
        display_order=payload.display_order,
        is_visible=payload.is_visible,
        visibility_scope=payload.visibility_scope,
        status=payload.status,
        required_feature_key=(payload.required_feature_key or "").strip() or None,
        required_permission=(payload.required_permission or "").strip() or None,
        required_plan=(payload.required_plan or "").strip() or None,
        allowed_roles=payload.allowed_roles or ["user", "admin"],
        is_archived=False,
        created_by=admin.id,
        updated_by=admin.id,
        created_at=now,
        updated_at=now,
    )
    db.add(item)
    db.flush()
    _record_audit(
        db,
        admin,
        "studio_navigation.item.create",
        str(item.id),
        {"menu_key": item.menu_key, "status": item.status, "route_path": item.route_path},
    )
    db.commit()
    db.refresh(item)
    return serialize_item(item)


def update_navigation_item(db: Session, admin: User, item_id: str, payload: NavItemUpdateRequest) -> Dict[str, Any]:
    ensure_navigation_seeded(db)
    try:
        item_uuid = uuid.UUID(item_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Invalid item_id UUID.") from exc

    item = db.scalar(select(StudioNavigationItem).where(StudioNavigationItem.id == item_uuid))
    if not item:
        raise HTTPException(status_code=404, detail="Navigation item not found.")

    before = serialize_item(item)
    data = payload.model_dump(exclude_unset=True)

    if "parent_id" in data:
        item.parent_id = _assert_valid_parent(db, item.id, data["parent_id"])

    effective_external = data.get("is_external", item.is_external)
    if "route_path" in data or "is_external" in data:
        raw_route = data.get("route_path", item.route_path)
        try:
            item.route_path = _validate_route(raw_route, effective_external)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        item.is_external = bool(effective_external)

    for field in (
        "label_en",
        "label_km",
        "description_en",
        "description_km",
        "icon",
        "display_order",
        "is_visible",
        "visibility_scope",
        "status",
        "required_feature_key",
        "required_permission",
        "required_plan",
        "allowed_roles",
    ):
        if field in data and data[field] is not None:
            setattr(item, field, data[field])

    item.updated_by = admin.id
    item.updated_at = _utcnow()
    _record_audit(
        db,
        admin,
        "studio_navigation.item.update",
        str(item.id),
        {"menu_key": item.menu_key, "before_status": before["status"], "after_status": item.status, "fields": list(data.keys())},
    )
    db.commit()
    db.refresh(item)
    return serialize_item(item)


def update_item_status(db: Session, admin: User, item_id: str, payload: NavStatusUpdateRequest) -> Dict[str, Any]:
    return update_navigation_item(db, admin, item_id, NavItemUpdateRequest(status=payload.status))


def update_item_visibility(db: Session, admin: User, item_id: str, payload: NavVisibilityUpdateRequest) -> Dict[str, Any]:
    return update_navigation_item(
        db,
        admin,
        item_id,
        NavItemUpdateRequest(
            is_visible=payload.is_visible,
            visibility_scope=payload.visibility_scope,
            allowed_roles=payload.allowed_roles,
            required_plan=payload.required_plan,
            required_feature_key=payload.required_feature_key,
        ),
    )


def archive_navigation_item(db: Session, admin: User, item_id: str, restore: bool = False) -> Dict[str, Any]:
    ensure_navigation_seeded(db)
    try:
        item_uuid = uuid.UUID(item_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Invalid item_id UUID.") from exc

    item = db.scalar(select(StudioNavigationItem).where(StudioNavigationItem.id == item_uuid))
    if not item:
        raise HTTPException(status_code=404, detail="Navigation item not found.")

    item.is_archived = not restore
    if not restore:
        item.is_visible = False
        item.status = "DISABLED"
    item.updated_by = admin.id
    item.updated_at = _utcnow()

    _record_audit(
        db,
        admin,
        "studio_navigation.item.restore" if restore else "studio_navigation.item.archive",
        str(item.id),
        {"menu_key": item.menu_key, "is_archived": item.is_archived},
    )
    db.commit()
    db.refresh(item)
    return serialize_item(item)


def reorder_navigation_items(db: Session, admin: User, payload: NavReorderRequest) -> Dict[str, Any]:
    ensure_navigation_seeded(db)
    all_rows = db.scalars(select(StudioNavigationItem)).all()
    by_id = {str(r.id): r for r in all_rows}

    # Pre-validate parent relationships and cycle prevention across the proposed batch
    proposed_parents: Dict[str, Optional[str]] = {k: (str(v.parent_id) if v.parent_id else None) for k, v in by_id.items()}
    for entry in payload.items:
        if entry.id not in by_id:
            raise HTTPException(status_code=404, detail=f"Navigation item '{entry.id}' not found.")
        if entry.parent_id and entry.parent_id == entry.id:
            raise HTTPException(status_code=422, detail="A navigation item cannot be its own parent.")
        if entry.parent_id and entry.parent_id not in by_id:
            raise HTTPException(status_code=404, detail=f"Parent item '{entry.parent_id}' not found.")
        proposed_parents[entry.id] = entry.parent_id

    for nid, pid in proposed_parents.items():
        if pid is not None and proposed_parents.get(pid) is not None:
            raise HTTPException(status_code=422, detail="Circular or >2-level nesting is not allowed.")

    now = _utcnow()
    for entry in payload.items:
        row = by_id[entry.id]
        row.parent_id = uuid.UUID(entry.parent_id) if entry.parent_id else None
        row.display_order = entry.display_order
        row.updated_by = admin.id
        row.updated_at = now

    _record_audit(
        db,
        admin,
        "studio_navigation.reorder",
        "batch",
        {"count": len(payload.items)},
    )
    db.commit()
    return get_admin_navigation_state(db)


def publish_navigation(db: Session, admin: User, payload: NavPublishRequest) -> Dict[str, Any]:
    ensure_navigation_seeded(db)
    rows = db.scalars(
        select(StudioNavigationItem)
        .where(StudioNavigationItem.is_archived.is_(False))
        .order_by(StudioNavigationItem.display_order, StudioNavigationItem.menu_key)
    ).all()
    snapshot = [serialize_item(r) for r in rows]

    latest = db.scalar(select(StudioNavigationVersion).order_by(desc(StudioNavigationVersion.version)).limit(1))
    next_version = (latest.version + 1) if latest else 1

    # Unmark previous published versions
    prev_published = db.scalars(
        select(StudioNavigationVersion).where(StudioNavigationVersion.is_published.is_(True))
    ).all()
    for v in prev_published:
        v.is_published = False

    new_ver = StudioNavigationVersion(
        id=uuid.uuid4(),
        version=next_version,
        is_published=True,
        snapshot_json=snapshot,
        change_summary=payload.change_summary.strip(),
        published_by=admin.id,
        created_at=_utcnow(),
    )
    db.add(new_ver)
    _record_audit(
        db,
        admin,
        "studio_navigation.publish",
        f"v{next_version}",
        {"version": next_version, "item_count": len(snapshot), "change_summary": new_ver.change_summary},
    )
    db.commit()
    invalidate_navigation_cache()
    return get_admin_navigation_state(db)


def rollback_navigation_version(db: Session, super_admin: User, target_version: int, reason: str) -> Dict[str, Any]:
    ensure_navigation_seeded(db)
    target = db.scalar(select(StudioNavigationVersion).where(StudioNavigationVersion.version == target_version))
    if not target or not isinstance(target.snapshot_json, list):
        raise HTTPException(status_code=404, detail=f"Navigation version {target_version} not found.")

    # Restore items in-place by stable ID/key without wiping unrelated tables
    existing_rows = db.scalars(select(StudioNavigationItem)).all()
    by_id = {str(r.id): r for r in existing_rows}
    snapshot_ids = {str(entry["id"]) for entry in target.snapshot_json}
    now = _utcnow()

    # Archive any items not present in target snapshot
    for rid, row in by_id.items():
        if rid not in snapshot_ids:
            row.is_archived = True
            row.is_visible = False
            row.status = "DISABLED"
            row.updated_by = super_admin.id
            row.updated_at = now

    # First pass: upsert root items, then child items
    ordered_entries = sorted(target.snapshot_json, key=lambda x: 0 if not x.get("parent_id") else 1)
    for entry in ordered_entries:
        rid = str(entry["id"])
        row = by_id.get(rid)
        if not row:
            row = StudioNavigationItem(
                id=uuid.UUID(rid),
                menu_key=entry["menu_key"],
                created_by=super_admin.id,
                created_at=now,
            )
            db.add(row)
            by_id[rid] = row
        row.parent_id = uuid.UUID(entry["parent_id"]) if entry.get("parent_id") else None
        row.label_en = entry["label_en"]
        row.label_km = entry["label_km"]
        row.description_en = entry.get("description_en", "")
        row.description_km = entry.get("description_km", "")
        row.icon = entry.get("icon", "LayoutDashboard")
        row.route_path = entry.get("route_path")
        row.is_external = bool(entry.get("is_external", False))
        row.display_order = int(entry.get("display_order", 0))
        row.is_visible = bool(entry.get("is_visible", True))
        row.visibility_scope = entry.get("visibility_scope", "authenticated")
        row.status = entry.get("status", "ACTIVE")
        row.required_feature_key = entry.get("required_feature_key")
        row.required_permission = entry.get("required_permission")
        row.required_plan = entry.get("required_plan")
        row.allowed_roles = entry.get("allowed_roles", ["user", "admin"])
        row.is_archived = bool(entry.get("is_archived", False))
        row.updated_by = super_admin.id
        row.updated_at = now

    db.flush()

    latest = db.scalar(select(StudioNavigationVersion).order_by(desc(StudioNavigationVersion.version)).limit(1))
    next_version = (latest.version + 1) if latest else 1
    for v in db.scalars(select(StudioNavigationVersion).where(StudioNavigationVersion.is_published.is_(True))).all():
        v.is_published = False

    new_ver = StudioNavigationVersion(
        id=uuid.uuid4(),
        version=next_version,
        is_published=True,
        snapshot_json=target.snapshot_json,
        change_summary=f"Rollback to v{target_version}: {reason}",
        published_by=super_admin.id,
        created_at=now,
    )
    db.add(new_ver)
    _record_audit(
        db,
        super_admin,
        "studio_navigation.rollback",
        f"v{target_version}->v{next_version}",
        {"target_version": target_version, "new_version": next_version, "reason": reason},
    )
    db.commit()
    invalidate_navigation_cache()
    return get_admin_navigation_state(db)
