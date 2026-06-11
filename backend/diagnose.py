"""Simulate what happens when the frontend calls /api/analyze"""
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient

async def main():
    client = AsyncIOMotorClient("mongodb://localhost:27017")
    db = client.previewers

    # Step 1: Get the active session token (what the browser cookie contains)
    sessions = []
    async for s in db.user_sessions.find({}, {"_id": 0}):
        sessions.append(s)
    
    if not sessions:
        print("FAIL: No sessions exist at all!")
        return
    
    print(f"Found {len(sessions)} session(s)")
    
    for s in sessions:
        token = s.get("session_token", "")
        user_id = s.get("user_id", "")
        expires = s.get("expires_at", "")
        print(f"  Session: token={token[:16]}... user_id={user_id} expires={expires}")
    
    # Step 2: Simulate get_current_user with the latest session token
    latest_session = sessions[-1]
    token = latest_session["session_token"]
    user_id = latest_session["user_id"]
    
    # Check: does the user exist?
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not user:
        print(f"FAIL: User {user_id} not found in users collection!")
        return
    print(f"\nUser found: {user.get('name')} ({user.get('email')})")
    
    # Step 3: Check channel_profiles for this user_id  
    cp = await db.channel_profiles.find_one({"user_id": user_id}, {"_id": 0})
    if not cp:
        print(f"FAIL: No channel_profiles for user_id={user_id}")
        return
    
    profile = cp.get("profile")
    if not profile:
        print(f"FAIL: channel_profiles document exists but 'profile' key is missing!")
        print(f"  Keys in document: {list(cp.keys())}")
        return
    
    print(f"\nChannel profile found!")
    print(f"  title: {profile.get('title')}")
    print(f"  has_real_analytics: {profile.get('has_real_analytics')}")
    print(f"  video_count: {profile.get('video_count')}")
    print(f"  top_5_videos count: {len(profile.get('top_5_videos', []))}")
    
    # Step 4: Now simulate what the browser ACTUALLY sends
    # The browser sends session_token as a cookie. But does the cookie actually get set?
    # Check if the cookie was set via set_cookie in /auth/session or /oauth/youtube/callback
    print("\n=== COOKIE DIAGNOSIS ===")
    print(f"The browser should have cookie 'session_token' = '{token[:16]}...'")
    print(f"Frontend is at: http://localhost:5173")
    print(f"Backend is at: http://127.0.0.1:8099")
    print(f"\nPOTENTIAL ISSUE: Frontend (localhost:5173) and Backend (127.0.0.1:8099) are DIFFERENT ORIGINS!")
    print(f"Cookies set with SameSite=None + Secure=True REQUIRE HTTPS!")
    print(f"On HTTP (no SSL), the browser SILENTLY DROPS the cookie!")
    print(f"\nThis is almost certainly why get_current_user returns None.")
    print(f"The cookie never arrives at the backend during /api/analyze calls.")

asyncio.run(main())
