"""Upload the allowlisted review site to the restricted FTPS account's root."""
import ftplib
import os
from pathlib import Path
import ssl

password = os.environ.get("FTPS_PASSWORD")
if not password:
    raise SystemExit("Missing STAGING_FTPS_PASSWORD secret")
files = [Path(name) for name in ("index.html", "style.css", "site.js", "report.js")]
for folder in (Path("data"), Path("i")):
    if not folder.is_dir():
        raise SystemExit(f"Missing site folder: {folder}")
    files.extend(path for path in sorted(folder.rglob("*")) if path.is_file() and not path.is_symlink())
if any(not path.is_file() or path.is_symlink() for path in files):
    raise SystemExit("A required site file is missing or is a symlink")

with ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=30) as ftp:
    ftp.connect(os.environ["FTPS_HOST"], int(os.environ["FTPS_PORT"]))
    ftp.auth()
    ftp.login(os.environ["FTPS_USERNAME"], password)
    ftp.prot_p()
    root = ftp.pwd()
    for path in files:
        ftp.cwd(root)
        for part in path.parts[:-1]:
            try:
                ftp.mkd(part)
            except ftplib.error_perm:
                pass
            ftp.cwd(part)
        with path.open("rb") as source:
            ftp.storbinary(f"STOR {path.name}", source)
    print(f"Uploaded {len(files)} site files; existing files were not deleted.")
