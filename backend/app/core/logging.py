"""
Logging configuration.
Provides human-readable format in development and JSON-structured
output in production for easy log aggregation (e.g. Loki, CloudWatch).
"""

import logging
import sys
from app.core.config import get_settings

settings = get_settings()


def setup_logging() -> None:
    """Configure root logger for the application."""
    log_level = logging.DEBUG if settings.DEBUG else logging.INFO

    if settings.APP_ENV == "production":
        # Structured JSON logging for production log aggregators
        try:
            import json_log_formatter  # type: ignore[import]

            formatter = json_log_formatter.JSONFormatter()
        except ImportError:
            formatter = logging.Formatter(
                '{"time":"%(asctime)s","level":"%(levelname)s","name":"%(name)s","msg":"%(message)s"}'
            )
    else:
        formatter = logging.Formatter(
            fmt="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(formatter)

    root_logger = logging.getLogger()
    root_logger.setLevel(log_level)
    root_logger.handlers = [handler]

    # Quieten noisy third-party loggers
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("openai").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine").setLevel(
        logging.INFO if settings.DEBUG else logging.WARNING
    )


def get_logger(name: str) -> logging.Logger:
    """Return a named logger. Call after setup_logging() has been invoked."""
    return logging.getLogger(name)
