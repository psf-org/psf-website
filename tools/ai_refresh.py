"""Update the assistant's memory from the site's public content (same as Dashboard → AI assistant memory →
"Update AI memory"). Run daily by ops/systemd/psf-ai-refresh.timer; safe to run by hand any time:
  api/.venv/bin/python tools/ai_refresh.py
"""

import asyncio
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))
os.chdir(Path(__file__).resolve().parents[1] / "api")

from app.db.engines import ApexSession  # noqa: E402
from app.modules.assistant import memory  # noqa: E402


async def main() -> None:
    async with ApexSession() as db:
        r = await memory.rebuild(db)
    print(f"AI memory updated: {r['copied']} · removed {r['removed']}")


if __name__ == "__main__":
    asyncio.run(main())
