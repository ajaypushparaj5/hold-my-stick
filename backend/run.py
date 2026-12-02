import uvicorn
from .config import setting, number
if __name__ == "__main__":
    uvicorn.run("backend.service:app", host=setting("SERVER_HOST"), port=number("SERVER_PORT"), access_log=False)
