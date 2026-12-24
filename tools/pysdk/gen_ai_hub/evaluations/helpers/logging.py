"""What the client is doing: set_log_level("INFO") shows every step."""
import logging

ROOT = "gen_ai_hub.evaluations"


def get_logger(name=ROOT):
    return logging.getLogger(name)


def set_log_level(level):
    logger = logging.getLogger(ROOT)
    logger.setLevel(level)
    if not logger.handlers and not logging.getLogger().handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s", "%H:%M:%S"))
        logger.addHandler(handler)
