import asyncio
from motor.motor_asyncio import AsyncIOMotorClient

async def main():
    client = AsyncIOMotorClient("mongodb://localhost:27017")
    db = client.previewers  # The correct DB_NAME from .env
    profile = await db.channel_profiles.find_one({}, sort=[("updated_at", -1)])
    if profile and "profile" in profile:
        print("has_real_analytics:", profile["profile"].get("has_real_analytics"))
        print("niche:", profile["profile"].get("title"))
    else:
        print("Profile empty!")
        
asyncio.run(main())
