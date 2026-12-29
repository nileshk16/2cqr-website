"""Upload changed staging assets over explicit FTPS."""
import ftplib
import hashlib
import io
import json
import os
from pathlib import Path
import ssl

MANIFEST = ".2cqr-deploy-checksums.json"


def read_manifest(ftp):
    buffer = io.BytesIO()
    try:
        ftp.retrbinary(f"RETR {MANIFEST}", buffer.write)
    except ftplib.error_perm as error:
        if str(error).startswith("550"):
            return None
        raise
    return json.loads(buffer.getvalue())


password = os.environ.get("FTPS_PASSWORD")
if not password:
    raise SystemExit("Missing STAGING_FTPS_PASSWORD secret")

public = Path("public")
if not (public / "index.html").is_file() or public.is_symlink():
    raise SystemExit("Missing public/index.html")
os.chdir(public)
extensions = {".html", ".css", ".js", ".webp", ".woff2", ".pdf", ".mp4", ".txt", ".xml"}
files = sorted(
    (
        path for path in Path(".").rglob("*")
        if path.is_file() and path.suffix.lower() in extensions
        and not any(part.startswith(".") or part in {"api", "enquiries", "private"} for part in path.parts)
    ),
    key=lambda path: (path == Path("index.html"), path.suffix == ".html", path.as_posix()),
)
if any(not path.is_file() or path.is_symlink() for path in files):
    raise SystemExit("A site file is missing or is a symlink")
checksums = {path.as_posix(): hashlib.sha256(path.read_bytes()).hexdigest() for path in files}

print("Connecting to staging over FTPS...", flush=True)
with ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=30) as ftp:
    ftp.connect(os.environ["FTPS_HOST"], int(os.environ["FTPS_PORT"]))
    ftp.auth()
    ftp.login(os.environ["FTPS_USERNAME"], password)
    ftp.prot_p()
    root = ftp.pwd()
    previous = read_manifest(ftp)
    changed = [path for path in files if (previous or {}).get(path.as_posix()) != checksums[path.as_posix()]]
    print(f"{len(changed)} to upload, {len(files) - len(changed)} unchanged.", flush=True)
    if changed:
        # Invalidate the baseline before writing files so a failed run cannot
        # cause a subsequent deployment to skip partially updated files.
        if previous is not None:
            ftp.delete(MANIFEST)
        current_dir = Path(".")
        for number, path in enumerate(changed, start=1):
            if path.parent != current_dir:
                ftp.cwd(root)
                for part in path.parts[:-1]:
                    try:
                        ftp.cwd(part)
                    except ftplib.error_perm:
                        ftp.mkd(part)
                        ftp.cwd(part)
                current_dir = path.parent
            print(f"[{number}/{len(changed)}] Uploading {path.as_posix()}", flush=True)
            with path.open("rb") as source:
                ftp.storbinary(f"STOR {path.name}", source)
        ftp.cwd(root)
        ftp.storbinary(f"STOR {MANIFEST}", io.BytesIO(json.dumps(checksums).encode()))
    print(f"Deployment complete. Uploaded {len(changed)} files.", flush=True)
