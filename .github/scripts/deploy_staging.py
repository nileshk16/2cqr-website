"""Upload changed site files over explicit FTPS."""
import ftplib
import hashlib
import io
import json
import os
from pathlib import Path
import ssl
from generated_cleanup import GENERATED_MANIFEST, LOCAL_MANIFEST, build_current, cleanup, read_previous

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
    raise SystemExit("Missing FTPS_PASSWORD")

public = Path("public")
if not (public / "index.html").is_file() or public.is_symlink():
    raise SystemExit("Missing public/index.html")
staging_enquiry = os.environ.get("DEPLOY_STAGING_ENQUIRY") == "true"
os.chdir(public)
extensions = {".html", ".css", ".js", ".webp", ".png", ".jpg", ".jpeg", ".gif", ".woff2", ".pdf", ".mp4", ".txt", ".xml"}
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
uploads = {path: path for path in files}
if staging_enquiry:
    # Explicit allowlist: never upload the private config or PHPMailer library.
    extras = {
        Path("enquiry.php"): Path("enquiry.php"),
        Path("enquiry-test.js"): Path("site.js"),
        Path("test-enquiry.html"): Path("../enquiry-setup/test-enquiry.html"),
    }
    if any(not source.is_file() or source.is_symlink() for source in extras.values()):
        raise SystemExit("Missing staging enquiry test file")
    uploads.update(extras)
checksums = {target.as_posix(): hashlib.sha256(source.read_bytes()).hexdigest() for target, source in uploads.items()}

generated = build_current(Path(LOCAL_MANIFEST), checksums)

print("Connecting over FTPS...", flush=True)
with ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=30) as ftp:
    ftp.connect(os.environ["FTPS_HOST"], int(os.environ["FTPS_PORT"]))
    ftp.auth()
    ftp.login(os.environ["FTPS_USERNAME"], password)
    ftp.prot_p()
    root = ftp.pwd()
    previous = read_manifest(ftp)
    previous_generated = read_previous(ftp)
    changed = [path for path in uploads if (previous or {}).get(path.as_posix()) != checksums[path.as_posix()]]
    print(f"{len(changed)} to upload, {len(uploads) - len(changed)} unchanged.", flush=True)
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
            with uploads[path].open("rb") as source:
                ftp.storbinary(f"STOR {path.name}", source)
        ftp.cwd(root)
        ftp.storbinary(f"STOR {MANIFEST}", io.BytesIO(json.dumps(checksums).encode()))
    ftp.cwd(root)
    removed = cleanup(ftp, previous_generated, generated, {p.as_posix() for p in uploads})
    ftp.cwd(root)
    temp_manifest = GENERATED_MANIFEST + ".tmp"
    ftp.storbinary(f"STOR {temp_manifest}", io.BytesIO(json.dumps(generated, sort_keys=True).encode()))
    ftp.rename(temp_manifest, GENERATED_MANIFEST)
    print(f"Removed {len(removed)} obsolete generated files.", flush=True)
    print(f"Deployment complete. Uploaded {len(changed)} files.", flush=True)
