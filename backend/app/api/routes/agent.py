"""
Agent router – natural language command endpoint.

Conversation history is owned by the client and passed in with each request.
The backend is stateless – history resets automatically when the chat window closes.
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
    conversation_history: list = Field(
        default_factory=list, description="Prior messages for multi-turn context."
    )


class AgentCommandResponse(BaseModel):
    response: str = Field(
        ..., description="Human-friendly confirmation of what the agent did."
    )
    conversation_history: list = Field(
        default_factory=list,
        description="Updated history to be passed back on the next turn.",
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
        response, new_history = await run_natural_language_pipeline(
            user_command=body.command,
            db_client=adapter,
            conversation_history=body.conversation_history,
        )
    except Exception as exc:
        logger.exception("Agent pipeline failed for user_id=%s", current_user.user_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="The agent encountered an error processing your command.",
        ) from exc

    return AgentCommandResponse(response=response, conversation_history=new_history)
