import datetime
from typing import List, Literal, Protocol

from pydantic import BaseModel, Field
from pydantic_ai import Agent, RunContext

# ==========================================
# 1. STRUCTURAL SCHEMAS (LLM Output Target)
# ==========================================


class FoodItemSchema(BaseModel):
    """Schema for a single grocery item extracted or inferred by the LLM."""

    name: str = Field(
        description="Clean, capitalized generic German name of the item (e.g. 'Vollmilch', 'Ananas', 'Dose Ananas')."
    )
    category: str = Field(
        description="Broad German category classification (e.g. 'Milchprodukte', 'Gemüse', 'Fleisch', 'Süßigkeiten')."
    )
    amount: float = Field(description="Numerical quantity of the item.")
    unit: Literal["ml", "g", "pcs"] = Field(
        description="Measurement unit. Use 'pcs' for loose single items like vegetables."
    )
    expected_expiration_date: str = Field(
        description="Expiration date in format YYYY-MM-DD. Calculate relative to current date if needed."
    )
    estimated_calories: int = Field(
        description="Rough calorie count estimation for the total specified amount."
    )
    price: float = Field(
        description="Total estimated German price for this quantity. Fallback to generic grocery averages if unknown."
    )


class ExtractedInventoryList(BaseModel):
    """Wrapper model for extracting multiple items simultaneously from receipts or images."""

    items: List[FoodItemSchema]


# ==========================================
# 2. MODULAR DATABASE INTERFACE (Dependencies)
# ==========================================


class DatabaseInterface(Protocol):
    """
    Protocol defining required database operations.
    Allows hot-swapping between SQLite and AWS-hosted databases.
    """

    def add_items(self, items: List[FoodItemSchema]) -> None: ...

    def update_item_status(
        self, item_name: str, action: Literal["opened", "wasted", "consumed", "deleted"]
    ) -> str:
        """
        Updates status or removes an item.
        'wasted' retains the item in the DB for stats.
        'consumed' / 'deleted' completely drops the item from the DB.
        """
        ...

    def process_cooked_meal(
        self, new_dish: FoodItemSchema, ingredients_to_delete: List[str]
    ) -> str:
        """
        Drops the consumed ingredients from the DB and inserts the newly created dish item.
        """
        ...


# ==========================================
# 3. AGENT INITIALIZATION & SYSTEM PROMPTS
# ==========================================

# Use a vision-capable fast model for receipts/images and text commands
orchestrator_agent = Agent(
    "openai:gpt-4o",
    deps_type=DatabaseInterface,
    result_type=ExtractedInventoryList,
)


@orchestrator_agent.system_prompt
def inject_system_rules(ctx: RunContext[DatabaseInterface]) -> str:
    current_date = datetime.date.today().strftime("%Y-%m-%d")
    return f"""
    You are the core intelligence unit of the 'Food Saver' kitchen management ecosystem.

    CRITICAL LIVE CONTEXT:
    - Current Date: {current_date} (Use this for all relative expiration calculations).

    EXTRACTION RULES:
    1. Parse user inputs (images, receipts, unstructured text) into the structured schema list.
    2. Fallback Policy: Never leave fields empty. If price, expiration date, or calories are missing on a receipt or textual input, compute a realistic, standard German grocery store estimation.
    3. Unit Alignment: Convert loose products to 'pcs'. Packages or clear weights must be assigned to 'g' or 'ml'.

    COMMAND ROUTING & STATUS LOGIC:
    - 'opened': User opened an item.
    - 'wasted': User threw away bad food (status must be set to 'wasted' for statistics).
    - 'consumed' / 'deleted': User ate or used up an item completely (item vanishes from database).
    - 'cooked': When a dish is cooked, use the `handle_cooked_dish` tool. You MUST evaluate a fresh expected expiration date and calorie count for the resulting dish.
    """


# ==========================================
# 4. FUNCTION TOOLS (Database Actions)
# ==========================================


@orchestrator_agent.tool
def inventory_modifier(
    ctx: RunContext[DatabaseInterface],
    item_name: str,
    action: Literal["opened", "wasted", "consumed", "deleted"],
) -> str:
    """
    Modifies the status of a specific item inside the user's inventory.
    Use 'wasted' if food went bad (to retain for stats).
    Use 'consumed' or 'deleted' if the food was eaten or used up (vanishes from DB).
    Assume the oldest or already 'opened' instance of the item is the target.
    """
    result_message = ctx.deps.update_item_status(item_name=item_name, action=action)
    return result_message


@orchestrator_agent.tool
def handle_cooked_dish(
    ctx: RunContext[DatabaseInterface],
    dish_name: str,
    ingredients_used: List[str],
    new_expiration_date: str,
    total_calories: int,
) -> str:
    """
    Aggregates ingredients together to log a newly cooked home meal.
    The agent computes the new expected expiration date (YYYY-MM-DD) and calories for the resulting dish.
    """
    new_dish = FoodItemSchema(
        name=dish_name,
        category="Gekochtes",
        amount=1.0,
        unit="pcs",
        expected_expiration_date=new_expiration_date,
        estimated_calories=total_calories,
        price=0.0,  # Prevent double-counting costs; price was already factored in the raw ingredients
    )
    result_message = ctx.deps.process_cooked_meal(
        new_dish=new_dish, ingredients_to_delete=ingredients_used
    )
    return result_message


# ==========================================
# 5. ENTRYPOINT RUNNERS (Called by Backend)
# ==========================================


def run_image_or_receipt_ingestion(
    image_bytes: bytes, mime_type: str, db_client: DatabaseInterface
) -> List[FoodItemSchema]:
    """
    Call this backend endpoint whenever a user uploads a receipt picture or a product snapshot.
    """
    result = orchestrator_agent.run_sync(
        "Extract all grocery items found within this visual layout.",
        deps=db_client,
        message_history=[],
    )

    db_client.add_items(result.output.items)
    return result.output.items


def run_natural_language_pipeline(
    user_command: str, db_client: DatabaseInterface, conversation_history: list = None
) -> str:
    """
    Call this backend endpoint to parse open conversation or text adjustments.
    """
    result = orchestrator_agent.run_sync(
        user_command, deps=db_client, message_history=conversation_history or []
    )

    if isinstance(result.output, ExtractedInventoryList) and result.output.items:
        db_client.add_items(result.output.items)
        item_names = ", ".join([i.name for i in result.output.items])
        return f"Successfully processed and added items: {item_names}"

    return "Command executed successfully."
