"""Structured logging configuration for VayuNetra."""

import logging
import sys


def setup_logging(level: int = logging.INFO) -> None:
    """Configure root logger with consistent timestamped formatting."""
    root = logging.getLogger()
    if root.handlers:
        return
    handler = logging.StreamHandler(sys.stdout)
    formatter = logging.Formatter(
        fmt="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%SZ",
    )
    handler.setFormatter(formatter)
    root.setLevel(level)
    root.addHandler(handler)


def get_logger(name: str) -> logging.Logger:
    """Get a module-scoped logger."""
    setup_logging()
    return logging.getLogger(name)
