import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import sys
import os

# Append the current directory so it can import youtube_oauth
sys.path.append(os.path.dirname(__file__))
from youtube_oauth import build_authed_profile

async def main():
    client = AsyncIOMotorClient("mongodb://localhost:27017")
    db = client.previews_db
    oauth = await db.channel_oauth.find_one({}, sort=[("connected_at", -1)])
    if not oauth:
        print("NO OAUTH TOKEN FOUND IN DB. (Artinya Anda belum login / menyambungkan YouTube)")
        return
    token = oauth.get("access_token")
    if not token:
        print("NO ACCESS TOKEN.")
        return
    
    print("Found access token, running build_authed_profile...")
    try:
        data = await build_authed_profile(token)
        print("SUCCESS! Data berhasil ditarik.")
        print("Has Analytics:", data["profile"].get("has_real_analytics"))
    except Exception as e:
        import traceback
        print("ERROR:", e)
        traceback.print_exc()

asyncio.run(main())
