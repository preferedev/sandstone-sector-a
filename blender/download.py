"""Download CC0 source maps. Rerun from project root if rebuilding from scratch."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess
import json

folder = Path("public/assets/textures")
folder.mkdir(parents=True, exist_ok=True)
sources = "yellow_plaster worn_cracked_plaster large_sandstone_blocks cobblestone_floor_08 wood_planks_dirt dark_wood metal_plate metal_plate_02 rusty_metal_02 brown_leather denim_fabric_04 goegap"
sources += " denim_fabric_06 fabric_leather_01 coast_sand_02"


def fetch(name):
    curl = ["curl", "--retry", "3", "-fsSL"]
    files = json.loads(
        subprocess.check_output(curl + [f"https://api.polyhaven.com/files/{name}"])
    )
    maps = (
        {"Diffuse": "base", "nor_gl": "normal", "Rough": "rough"}
        if name != "goegap"
        else {"hdri": "sky"}
    )
    for channel, suffix in maps.items():
        fmt = "hdr" if channel == "hdri" else "jpg"
        info = files[channel]["2k" if fmt == "hdr" else "1k"][fmt]
        path = folder / f"{name}_{suffix}.{fmt}"
        if not path.exists() or path.stat().st_size != info["size"]:
            subprocess.run(curl + [info["url"], "-o", path], check=True)
        assert path.stat().st_size == info["size"], path
        print(path)


with ThreadPoolExecutor(5) as pool:
    list(pool.map(fetch, sources.split()))
