import os

# Tests never call the real Claude API: offline mode is free and gives the same result every run.
os.environ["AI_MODE"] = "offline"
os.environ["AI_INTERNAL_TOKEN"] = "test-token"
os.environ.pop("EMBEDDING_PROVIDER", None)
