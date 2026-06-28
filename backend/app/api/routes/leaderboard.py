"""
Leaderboard router – returns a ranked list of all users by savings.

Ranking criteria: total_saved_eur DESC (primary), items_rescued DESC (secondary).
Requires a valid Bearer JWT so only authenticated users can see the leaderboard.
"""

import logging
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db import models
from app.db.schemas import LeaderboardEntry
from app.api.dependencies import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/leaderboard", tags=["leaderboard"])


@router.get(
    "",
    response_model=list[LeaderboardEntry],
    summary="Get top users ranked by savings",
)
def get_leaderboard(
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: models.User = Depends(get_current_user),
) -> list[LeaderboardEntry]:
    """
    Return users ranked by total_saved_eur descending.
    Secondary sort: items_rescued descending.
    """
    users = (
        db.query(models.User)
        .order_by(
            models.User.total_saved_eur.desc(),
            models.User.items_rescued.desc(),
        )
        .limit(limit)
        .all()
    )

    return [
        LeaderboardEntry(
            rank=i + 1,
            user_id=u.user_id,
            display_name=u.display_name,
            avatar_url=u.avatar_url,
            total_saved_eur=float(u.total_saved_eur or 0.0),
            items_rescued=int(u.items_rescued or 0),
        )
        for i, u in enumerate(users)
    ]
