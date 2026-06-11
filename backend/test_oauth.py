import asyncio
import sys
import os
import traceback
from server import oauth_yt_start

class MockRequest:
    pass

async def test():
    req = MockRequest()
    try:
        res = await oauth_yt_start(req)
        print(res)
    except Exception as e:
        traceback.print_exc()

asyncio.run(test())
