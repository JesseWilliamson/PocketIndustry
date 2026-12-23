"""Restore the three binary frameworks in the small GitHub package from Godot 4.8."""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib
import os
import plistlib
import shutil
import subprocess
import sys
import zipfile
ROOT = Path(__file__).resolve().parent
URL = "https://github.com/godotengine/godot-builds/releases/download/4.8-stable/Godot_v4.8-stable_export_templates.tpz"
IOS_SHA = "03c70ecf0ae27885ca93ce942e74dd4c0d5f7354370f7fa2152ba68c24174d1e"
FRAMEWORKS = {"libgodot.ios.release": "WinterPass", "MoltenVK": "MoltenVK", "AccessKit": "AccessKit"}

def restore(archive):
    if hashlib.sha256(archive.read_bytes()).hexdigest() != IOS_SHA:
        raise SystemExit("Unexpected iOS template. Refusing to use it.")
    with zipfile.ZipFile(archive) as bundle:
        for src, dest in FRAMEWORKS.items():
            prefix = src + ".xcframework/"
            for item in bundle.namelist():
                if not item.startswith(prefix) or item.endswith("/"):
                    continue
                target = ROOT / (dest + ".xcframework") / item[len(prefix):]
                target.parent.mkdir(exist_ok=True, parents=True)
                with bundle.open(item) as inp, target.open("wb") as out:
                    shutil.copyfileobj(inp, out)

def main():
    if len(sys.argv) > 1:
        restore(Path(sys.argv[1]))
    elif not all((ROOT/(d+".xcframework")/"Info.plist").is_file() for d in FRAMEWORKS.values()):
        with TemporaryDirectory() as tmp:
            tpz = Path(tmp)/"templates.tpz"
            archive = Path(tmp)/"ios.zip"
            print("Downloading the official Godot 4.8 export templates", flush=True)
            subprocess.run(["curl", "-fsSL", "--retry", "3", "--max-time", "420", "-o", str(tpz), URL],check=True)
            with zipfile.ZipFile(tpz) as bundle, bundle.open("templates/ios.zip") as inp, archive.open("wb") as out:
                shutil.copyfileobj(inp, out)
            restore(archive)
    for name in FRAMEWORKS.values():
        path = ROOT/(name+".xcframework")
        meta = plistlib.loads((path/"Info.plist").read_bytes())
        # The iOS export ZIP has a shared MoltenVK manifest, but ships only the iOS slices.
        ios = [x for x in meta["AvailableLibraries"] if x["SupportedPlatform"] == "ios"]
        if len(ios) != len(meta["AvailableLibraries"]):
            meta["AvailableLibraries"] = ios
            (path/"Info.plist").write_bytes(plistlib.dumps(meta))
        if not any(x["LibraryIdentifier"] == "ios-arm64" for x in ios):
            raise SystemExit("Missing iPhone library")
        for item in ios:
            binary = path/item["LibraryIdentifier"]/item["LibraryPath"]
            if not binary.is_file() or binary.stat().st_size < 100000:
                raise SystemExit("Missing library " + str(binary))
    print("Godot's iOS frameworks are ready.")

if __name__ == "__main__":
    main()
