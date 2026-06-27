"""
Users router: endpoints for user management.
"""

import logging
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.schemas import UserCreate, UserRead, UserLogin, UserRegister, TokenResponse
from app.services import user_service
from app.core.security import get_current_user


logger = logging.getLogger(__name__)
router = APIRouter(prefix="/users", tags=["users"])

#@router.post("/login", response_model=TokenResponse)
#def login(payload: UserLogin, db: Session = Depends(get_db)):
    # TODO: warten auf DB → user_service.authenticate_user(db, payload.email, payload.password)
 #   raise HTTPException(status_code=501, detail="Not implemented yet")

@router.post(
    "/login",
    response_model=UserRead,
    status_code=status.HTTP_200_OK,
    summary="Create a user and return the generated user_id",
    description="Creates a new user. The database assigns user_id automatically.",
)
def login(payload: UserCreate, db: Session = Depends(get_db)) -> UserRead:
    user = user_service.create_user(db, payload)
    return UserRead.model_validate(user)


@router.get("/me", response_model=UserRead, summary="Get currently authenticated user")
def get_me(current_user=Depends(get_current_user)) -> UserRead:
    return UserRead.model_validate(current_user)


@router.get(
    "/{user_id}",
    response_model=UserRead,
    summary="Get user by user_id",
)
def get_user(user_id: int, db: Session = Depends(get_db)) -> UserRead:
    user = user_service.get_user_by_user_id(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User '{user_id}' not found.",
        )
    return UserRead.model_validate(user)

#@router.post("/register", response_model=UserRead, status_code=201)
#def register(payload: UserRegister, db: Session = Depends(get_db)):
    # TODO: warten auf DB → user_service.register_user(db, payload)
 #   raise HTTPException(status_code=501, detail="Not implemented yet")
