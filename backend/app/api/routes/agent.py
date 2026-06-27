"""
Agent router – natural language command endpoint.

The agent interprets free-text commands and executes the appropriate
inventory operations (add, modify status, remove, log cooked meal).

Conversation history is currently stateless (Option A): each request
is self-contained. To upgrade to client-owned history (Option B), add
a `conversation_history: list = []` field to AgentCommandRequest and
pass it through to run_natural_language_pipeline.
"""

import logging

from agent.agent import run_natural_language_pipeline
from agent.db_adapter import SQLiteDatabaseAdapter
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db import models
from app.db.database import get_db

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/agent", tags=["agent"])


class AgentCommandRequest(BaseModel):
    command: str = Field(
        ..., min_length=1, description="Natural language command from the user."
    )


class AgentCommandResponse(BaseModel):
    response: str = Field(
        ..., description="Human-friendly confirmation of what the agent did."
    )


@router.post(
    "/command",
    response_model=AgentCommandResponse,
    summary="Send a natural language command to the inventory agent",
)
async def agent_command(
    body: AgentCommandRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> AgentCommandResponse:
    """
    Accepts a German free-text command and lets the agent decide what DB operation to perform.

    Examples:
    - „Ich habe 1 Liter Milch und ein Dutzend Eier gekauft.“
    - „Der Joghurt ist schlecht geworden, markiere ihn als weggeworfen.“
    - „Ich habe mit den Tomaten und dem Hackfleisch Nudeln gekocht.“
    - „Entferne den alten Käse.“
    """
    adapter = SQLiteDatabaseAdapter(db=db, user_id=current_user.user_id)

    try:
        response = await run_natural_language_pipeline(
            user_command=body.command,
            db_client=adapter,
        )
    except Exception as exc:
        logger.exception("Agent pipeline failed for user_id=%s", current_user.user_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="The agent encountered an error processing your command.",
        ) from exc

    return AgentCommandResponse(response=response)
