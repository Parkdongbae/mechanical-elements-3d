# edge-tts 여러 토막 → mp3. build.mjs 가 부른다.
#   python scripts/tech-narr/tts_batch.py <jobs.json> <voice> <rate e.g. +0%>
# jobs.json = [{ "text": "...", "out": "path.mp3" }]
import asyncio
import json
import sys

import edge_tts


async def one(sem, job, voice, rate):
    async with sem:
        for attempt in range(4):
            try:
                await edge_tts.Communicate(job["text"], voice, rate=rate).save(job["out"])
                return True
            except Exception as e:  # noqa: BLE001
                if attempt == 3:
                    print("FAIL", job["out"], e, file=sys.stderr)
                    return False
                await asyncio.sleep(1.5 * (attempt + 1))


async def main():
    jobs = json.load(open(sys.argv[1], encoding="utf-8"))
    voice, rate = sys.argv[2], sys.argv[3]
    sem = asyncio.Semaphore(6)
    res = await asyncio.gather(*[one(sem, j, voice, rate) for j in jobs])
    print(f"done {sum(res)}/{len(res)}")
    sys.exit(0 if all(res) else 1)


asyncio.run(main())
