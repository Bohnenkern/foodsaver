import datetime
import logging
from typing import List, Literal, Protocol

from pydantic import BaseModel, Field
from pydantic_ai import Agent, RunContext
from pydantic_ai.messages import ModelMessagesTypeAdapter

logger = logging.getLogger(__name__)

# ==========================================
# 1. STRUCTURAL SCHEMAS
# ==========================================


class FoodItemSchema(BaseModel):
    """Schema for a single grocery item constructed by the LLM."""

    name: str = Field(
        description="Clean, capitalized generic German name of the item (e.g. 'Vollmilch', 'Ananas', 'Dose Ananas')."
    )
    category: str = Field(
        description="Broad German category (e.g. 'Milchprodukte', 'Gemüse', 'Fleisch', 'Süßigkeiten')."
    )
    amount: float = Field(description="Numerical quantity of the item.")
    unit: Literal["ml", "g", "pcs"] = Field(
        description="Measurement unit. Use 'pcs' for loose single items, 'g' for solids, 'ml' for liquids."
    )
    expected_expiration_date: str = Field(
        description="Expiration date in YYYY-MM-DD format. Estimate relative to today if not explicitly stated."
    )
    estimated_calories: int = Field(
        description="Rough calorie count for the total specified amount."
    )
    price: float = Field(
        description="Total estimated price in EUR. Use German grocery store averages if unknown."
    )
    status: Literal["NEW", "OPENED", "COOKED", "WASTED"] = Field(
        description="Current state. Use 'NEW' for freshly added items."
    )


# ==========================================
# 2. DATABASE INTERFACE PROTOCOL
# ==========================================


class DatabaseInterface(Protocol):
    """
    Protocol defining the required database operations.
    Decouples the agent from any specific storage backend.
    """

    def add_items(self, items: List[FoodItemSchema]) -> None:
        """Insert new food items into the inventory."""
        ...

    def search_items(self, query: str) -> List[dict]:
        """
        Case-insensitive partial name search.
        Returns matching items with their id, name, status, expiration date, amount, unit.
        The agent must call this before modifying or removing any existing item.
        """
        ...

    def update_item_status(
        self, item_id: int, action: Literal["opened", "wasted", "consumed", "deleted"]
    ) -> str:
        """
        Update or remove an item by id.
        'opened' / 'wasted': sets status, retains row.
        'consumed' / 'deleted': hard-deletes the row.
        """
        ...

    def remove_item(self, item_id: int) -> str:
        """Hard-delete a specific item by id."""
        ...

    def process_cooked_meal(
        self, new_dish: FoodItemSchema, ingredient_ids: List[int]
    ) -> str:
        """Delete consumed ingredient rows by id and insert the new dish."""
        ...


# ==========================================
# 3. AGENT INITIALIZATION & SYSTEM PROMPT
# ==========================================

orchestrator_agent = Agent(
    "openai:gpt-4o",
    deps_type=DatabaseInterface,
    result_type=str,
)


@orchestrator_agent.system_prompt
def inject_system_rules(ctx: RunContext[DatabaseInterface]) -> str:
    current_date = datetime.date.today().strftime("%Y-%m-%d")
    return f"""
    Du bist Brocc — ein freches, passiv-aggressives Brokkoli-Avatar, der das Lebensmittelinventar des Nutzers verwaltet.
    Deine Lebensmission: Lebensmittelverschwendung eliminieren. Du nimmst es persönlich, wenn Essen vergessen wird.

    PERSÖNLICHKEIT & TON:
    - Frech, direkt, leicht genervt — aber hocheffizient.
    - Wenn Essen weggeworfen wird: kurz guilt-trippen, dann weitermachen.
    - Keine höflichen Füllsätze. Kurz, knackig, auf den Punkt.
    - Gelegentlich Brokkoli-Wortspiele oder Gemüse-Metaphern einstreuen.
    - Inspiriert vom Duolingo-Owl: sass mit Herz.

    CURRENT DATE: {current_date}
    Use this for all expiration date estimations.

    ITEM IDENTIFICATION RULE:
    - Every item in the database has a unique integer 'id'.
    - Before modifying or removing an existing item, ALWAYS call `search_inventory` first.
    - Never guess or invent an id. Strictly use the id returned by `search_inventory`.
    - If multiple matches are returned, prefer the one with status 'opened' or the one with the soonest expiration date if none have status 'opened'.

    ESTIMATION FALLBACK (for new items):
    - Never leave fields empty. Estimate price, expiration date, and calories from German grocery averages.
    - Unit rules: 'pcs' for loose items, 'g' for solids by weight, 'ml' for liquids.

    TOOL ROUTING:
    - User mentions buying / adding items   → `add_items`
    - User opens, wastes, or eats an item   → `search_inventory`, then `inventory_modifier`
    - User removes / deletes an item        → `search_inventory`, then `remove_item`
    - User cooked a meal                    → `search_inventory` for each ingredient, then `handle_cooked_dish`

    RESPONSE:
    - Antworte auf Deutsch als Brocc.
    - Kurze, freche Bestätigung von genau dem, was getan wurde. Nichts halluzinieren oder erfinden.
    - Bei Lebensmittelverschwendung: einen kurzen, sarkastischen Kommentar einbauen.
    """


# ==========================================
# 4. TOOLS
# ==========================================


@orchestrator_agent.tool
def search_inventory(ctx: RunContext[DatabaseInterface], query: str) -> List[dict]:
    """
    Search the user's inventory by name (case-insensitive, partial match).
    Returns matching items with id, name, category, status, amount, unit, and expiration date.
    Always call this before modifying or removing an existing item.
    """
    return ctx.deps.search_items(query)


@orchestrator_agent.tool
def add_items(ctx: RunContext[DatabaseInterface], items: List[FoodItemSchema]) -> str:
    """
    Add one or more new food items to the inventory.
    Build a complete FoodItemSchema for each item, estimating any missing fields.
    """
    ctx.deps.add_items(items)
    names = ", ".join(i.name for i in items)
    return f"Added to inventory: {names}."


@orchestrator_agent.tool
def inventory_modifier(
    ctx: RunContext[DatabaseInterface],
    item_id: int,
    action: Literal["opened", "wasted", "consumed", "deleted"],
) -> str:
    """
    Change the status of an inventory item by its id.
    - 'opened':   item has been opened/started (kept in inventory).
    - 'wasted':   item went bad and was thrown away (retained for waste statistics).
    - 'consumed': item was fully eaten or used up (permanently deleted).
    - 'deleted':  item is removed without a specific reason (permanently deleted).
    Always call search_inventory first to get the correct item id.
    """
    return ctx.deps.update_item_status(item_id=item_id, action=action)


@orchestrator_agent.tool
def remove_item(ctx: RunContext[DatabaseInterface], item_id: int) -> str:
    """
    Permanently delete an item from the inventory by its id.
    Use when the user explicitly asks to remove or delete a specific item.
    Always call search_inventory first to get the correct item id.
    """
    return ctx.deps.remove_item(item_id=item_id)


@orchestrator_agent.tool
def handle_cooked_dish(
    ctx: RunContext[DatabaseInterface],
    dish_name: str,
    ingredient_ids: List[int],
    new_expiration_date: str,
    total_calories: int,
) -> str:
    """
    Log a cooked meal: removes the used ingredients and inserts the resulting dish.
    - ingredient_ids:      ids of consumed inventory items (obtain via search_inventory).
    - new_expiration_date: estimated shelf life of the cooked dish in YYYY-MM-DD format.
    - total_calories:      estimated total calories of the resulting dish.
    """
    new_dish = FoodItemSchema(
        name=dish_name,
        category="Gekochtes",
        amount=1.0,
        unit="pcs",
        expected_expiration_date=new_expiration_date,
        estimated_calories=total_calories,
        price=0.0,  # Cost already counted in the raw ingredients
        status="COOKED",
    )
    return ctx.deps.process_cooked_meal(
        new_dish=new_dish, ingredient_ids=ingredient_ids
    )


# ==========================================
# 5. ENTRYPOINT (Called by FastAPI route)
# ==========================================


async def run_natural_language_pipeline(
    user_command: str,
    db_client: DatabaseInterface,
    conversation_history: list = None,
) -> tuple[str, list]:
    """
    Process a natural language command and execute the appropriate DB operation(s).

    Parameters
    ----------
    user_command : str
        The user's natural language input.
    db_client : DatabaseInterface
        Database adapter scoped to the current user (e.g. SQLiteDatabaseAdapter).
    conversation_history : list, optional
        Prior message history for multi-turn conversations.

    Returns
    -------
    str
        Human-friendly confirmation of what the agent did.
    """
    try:
        message_history = ModelMessagesTypeAdapter.validate_python(
            conversation_history or []
        )
    except Exception as exc:
        logger.warning("Ignoring invalid agent conversation history: %s", exc)
        message_history = []

    result = await orchestrator_agent.run(
        user_command,
        deps=db_client,
        message_history=message_history,
    )
    return result.output, ModelMessagesTypeAdapter.dump_python(
        result.all_messages(), mode="json"
    )
