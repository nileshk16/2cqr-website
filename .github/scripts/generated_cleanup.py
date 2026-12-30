"""Safely remove previously published generated files no longer in the build."""
import ftplib
import hashlib
import io
import json
import re
from pathlib import PurePosixPath

GENERATED_MANIFEST = '.2cqr-generated-files.json'
LOCAL_MANIFEST = '.2cqr-generated-local.json'
SLUG = r'[a-z0-9]+(?:-[a-z0-9]+)*'
PAGE = re.compile(rf'{SLUG}/index\.html\Z')
IMAGE = re.compile(rf'img/generated/{SLUG}-[0-9]+\.(?:png|jpe?g|gif|webp)\Z')
DIGEST = re.compile(r'[0-9a-f]{64}\Z')
RESERVED = {'blog/index.html', 'case-studies/index.html', 'portfolio/index.html'}


def valid_path(path):
    return isinstance(path, str) and path not in RESERVED and bool(PAGE.fullmatch(path) or IMAGE.fullmatch(path))


def validate(mapping):
    if not isinstance(mapping, dict):
        raise ValueError('Invalid generated file manifest')
    for path, digest in mapping.items():
        if not valid_path(path) or not isinstance(digest, str) or not DIGEST.fullmatch(digest):
            raise ValueError(f'Invalid generated file manifest entry: {path!r}')
    return mapping


def read_previous(ftp):
    output = io.BytesIO()
    try:
        ftp.retrbinary('RETR ' + GENERATED_MANIFEST, output.write)
    except ftplib.error_perm as error:
        if str(error).startswith('550'):
            # Do not assume a permission error means a missing tracking file.
            try:
                ftp.size(GENERATED_MANIFEST)
            except ftplib.error_perm as size_error:
                if str(size_error).startswith('550'):
                    return None
            raise
        raise
    return validate(json.loads(output.getvalue()))


def build_current(local_manifest, checksums):
    paths = json.loads(local_manifest.read_text(encoding='utf-8'))
    if not isinstance(paths, list) or any(not valid_path(path) for path in paths) or len(set(paths)) != len(paths):
        raise ValueError('Invalid local generated file list')
    return validate({path: checksums[path] for path in paths})


def cleanup(ftp, previous, current, all_uploads):
    if previous is None:
        print('No previous generated-file tracking: starting tracking without deleting existing files.')
        return []
    removed = []
    for path in sorted(set(previous) - set(current) - set(all_uploads)):
        data = io.BytesIO()
        try:
            ftp.retrbinary('RETR ' + path, data.write)
        except ftplib.error_perm as error:
            # An earlier attempt may have removed this file. Check its parent
            # directory explicitly; ambiguous errors stop the deployment.
            if not str(error).startswith('550'):
                raise
            parent = str(PurePosixPath(path).parent)
            names = {PurePosixPath(name).name for name in ftp.nlst(parent)}
            if PurePosixPath(path).name in names:
                raise
            print(f'Already absent: {path}')
            continue
        if hashlib.sha256(data.getvalue()).hexdigest() != previous[path]:
            raise ValueError(f'Refusing to delete changed server file: {path}')
        ftp.delete(path)
        removed.append(path)
        print(f'Removed generated file: {path}', flush=True)
    return removed
