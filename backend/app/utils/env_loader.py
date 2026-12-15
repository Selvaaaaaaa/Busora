import os
from dotenv import load_dotenv

def load_env():
    env = os.getenv("ENV", "development")
    if env == "staging":
        return
    env_file = f".env.{env}" if env != "development" else ".env"
    load_dotenv(env_file)
