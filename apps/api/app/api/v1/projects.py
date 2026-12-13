"""Projects CRUD, soft-delete, and cover artwork management."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, verify_csrf
from app.db.session import get_db
from app.models.all_models import Project, Song, User
from app.schemas.common import ProjectCreateRequest, ProjectUpdateRequest

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.get("")
def list_projects(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    projects = db.scalars(
        select(Project)
        .where(Project.user_id == user.id, Project.deleted_at.is_(None))
        .order_by(desc(Project.updated_at))
    ).all()
    results = []
    for p in projects:
        song_count = db.scalar(
            select(func.count(Song.id)).where(Song.project_id == p.id, Song.deleted_at.is_(None))
        ) or 0
        results.append(
            {
                "id": str(p.id),
                "name": p.name,
                "description": p.description,
                "cover_file_id": str(p.cover_file_id) if p.cover_file_id else None,
                "song_count": song_count,
                "created_at": p.created_at.isoformat(),
                "updated_at": p.updated_at.isoformat(),
            }
        )
    return {"items": results}


@router.post("", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def create_project(body: ProjectCreateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    project = Project(user_id=user.id, name=body.name.strip(), description=body.description)
    db.add(project)
    db.commit()
    db.refresh(project)
    return {
        "id": str(project.id),
        "name": project.name,
        "description": project.description,
        "created_at": project.created_at.isoformat(),
    }


@router.get("/{project_id}")
def get_project(project_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    project = db.scalar(
        select(Project).where(Project.id == project_id, Project.user_id == user.id, Project.deleted_at.is_(None))
    )
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    songs = db.scalars(
        select(Song)
        .where(Song.project_id == project.id, Song.user_id == user.id, Song.deleted_at.is_(None))
        .order_by(desc(Song.created_at))
    ).all()
    return {
        "id": str(project.id),
        "name": project.name,
        "description": project.description,
        "cover_file_id": str(project.cover_file_id) if project.cover_file_id else None,
        "created_at": project.created_at.isoformat(),
        "songs": [
            {
                "id": str(s.id),
                "title": s.title,
                "genre": s.genre,
                "source_type": s.source_type,
                "audio_file_id": str(s.audio_file_id) if s.audio_file_id else None,
                "duration_seconds": s.duration_seconds,
                "is_favorite": s.is_favorite,
                "created_at": s.created_at.isoformat(),
            }
            for s in songs
        ],
    }


@router.patch("/{project_id}", dependencies=[Depends(verify_csrf)])
def update_project(
    project_id: uuid.UUID,
    body: ProjectUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = db.scalar(
        select(Project).where(Project.id == project_id, Project.user_id == user.id, Project.deleted_at.is_(None))
    )
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    if body.name is not None:
        project.name = body.name.strip()
    if body.description is not None:
        project.description = body.description
    if body.cover_file_id is not None:
        project.cover_file_id = body.cover_file_id
    db.commit()
    return {"message": "Project updated.", "id": str(project.id)}


@router.delete("/{project_id}", dependencies=[Depends(verify_csrf)])
def delete_project(project_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    project = db.scalar(
        select(Project).where(Project.id == project_id, Project.user_id == user.id, Project.deleted_at.is_(None))
    )
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    project.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Project deleted."}
