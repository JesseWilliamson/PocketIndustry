"""Reassemble the full scene next to Mobile, without replacing any Blender edits."""
import hashlib
from pathlib import Path

folder = Path(__file__).resolve().parent
output = folder.parent / "WinterPass.blend"
expected = "1d2526dd994b6b89a8d1dbfe5fff89dd9b4b064ed37a524011549ea347a2933b"

if output.exists():
    if hashlib.sha256(output.read_bytes()).hexdigest() == expected:
        print(f"Already verified {output}")
        raise SystemExit()
    raise SystemExit(f"Preserving your edits. Move {output} before restoring the original.")

scene = b"".join((folder / f"WinterPass.blend.{i:02d}").read_bytes() for i in range(19))
if hashlib.sha256(scene).hexdigest() != expected:
    raise SystemExit("Blender source checksum failed. Restore the model parts from git.")
with output.open("xb") as stream:
    stream.write(scene)
print(f"Verified and wrote {output}")
