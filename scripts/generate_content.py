from pathlib import Path
import datetime, html, json, re, shutil, sys, zipfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
CONTENT = ROOT / 'content'
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
P = '{http://schemas.openxmlformats.org/package/2006/relationships}'
CATEGORIES = {'Business', 'Knowledge', 'Retail', 'Technology'}

def esc(value): return html.escape(str(value), quote=True)

def generate():
    pages = []
    seen = set()
    for kind in ('blog', 'case-studies', 'portfolio'):
        folder = CONTENT / kind
        for doc in sorted(folder.glob('*.docx')):
            if doc.name.startswith('~$'): continue
            meta_path = doc.with_suffix('.json')
            meta = {}
            with zipfile.ZipFile(doc) as source:
                document = ET.fromstring(source.read('word/document.xml'))
                keys = {'slug':'slug', 'date':'date', 'category':'category', 'meta description':'description', 'img alt tag':'image_alt', 'image alt text':'image_alt'}
                for paragraph in document.findall(f'.//{W}body/{W}p'):
                    text = ''.join(t.text or '' for t in paragraph.iter(W+'t')).strip()
                    key, sep, value = text.partition(':')
                    if sep and key.strip().lower() in keys: meta[keys[key.strip().lower()]] = value.strip()
            if meta_path.is_file(): meta.update(json.loads(meta_path.read_text(encoding='utf-8-sig')))
            meta.setdefault('slug', re.sub(r'[^a-z0-9]+', '-', doc.stem.lower()).strip('-'))
            slug = meta.get('slug', '')
            if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', slug): raise ValueError(f'{meta_path}: invalid slug')
            if slug in seen or (PUBLIC / slug).exists(): raise ValueError(f'{meta_path}: slug already exists: {slug}')
            seen.add(slug)
            if not meta.get('date'): raise ValueError(f'{doc}: add Date: YYYY-MM-DD')
            date = datetime.date.fromisoformat(meta['date'])
            description = meta.get('description', '').strip()
            if not description: raise ValueError(f'{meta_path}: description is required')
            if any((PUBLIC / 'img' / 'generated').glob(f'{slug}-*')): raise ValueError(f'{meta_path}: generated image name already exists')
            category = meta.get('category', '')
            if kind == 'blog' and category not in CATEGORIES: raise ValueError(f'{meta_path}: category must be Business, Knowledge, Retail or Technology')
            with zipfile.ZipFile(doc) as z:
                xml = ET.fromstring(z.read('word/document.xml'))
                try: relroot = ET.fromstring(z.read('word/_rels/document.xml.rels'))
                except KeyError: relroot = ET.Element('empty')
                rels = {r.get('Id'): r.get('Target') for r in relroot}
                paragraphs = []
                images = []
                for paragraph in xml.findall(f'.//{W}body/{W}p'):
                    text = ''.join(t.text or '' for t in paragraph.iter(W+'t')).strip()
                    pieces = []
                    for node in paragraph:
                        if node.tag not in (W+'r', W+'hyperlink'): continue
                        value = ''.join(t.text or '' for t in node.iter(W+'t'))
                        if not value: continue
                        value = esc(value)
                        if node.tag == W+'hyperlink':
                            url = rels.get(node.get(R+'id'), '')
                            if re.match(r'^(https?://|mailto:|tel:)', url, re.I): value = f'<a href="{esc(url)}">{value}</a>'
                        elif node.find(f'{W}rPr/{W}b') is not None: value = f'<strong>{value}</strong>'
                        pieces.append(value)
                    formatted = ''.join(pieces)
                    style_el = paragraph.find(f'{W}pPr/{W}pStyle')
                    style = (style_el.get(W+'val', '') if style_el is not None else '').lower()
                    for b in paragraph.iter(A+'blip'):
                        target = rels.get(b.get(R+'embed'), '')
                        target = target.removeprefix('../')
                        if not target.startswith('media/') or '..' in Path(target).parts: raise ValueError(f'{doc}: unsupported embedded image')
                        ext = Path(target).suffix.lower()
                        if ext not in ('.png', '.jpg', '.jpeg', '.webp', '.gif'): raise ValueError(f'{doc}: unsupported image format {ext}')
                        images.append((f'{slug}-{len(images)+1}{ext}', z.read('word/'+target)))
                        paragraphs.append(('image', images[-1][0]))
                    if text: paragraphs.append((style, (text, formatted)))
                if not paragraphs: raise ValueError(f'{doc}: document is empty')
                title = meta.get('title', '').strip() or next((t[0] for s,t in paragraphs if s != 'image'), '')
                if not title: raise ValueError(f'{doc}: title is required')
                first = next(i for i, (s,t) in enumerate(paragraphs) if s != 'image')
                paragraphs.pop(first)
                body = []
                for style, text in paragraphs:
                    if style == 'image': body.append(f'<figure><img src="../img/generated/{esc(text)}" alt="{esc(meta.get("image_alt", title))}" loading="lazy"></figure>'); continue
                    raw, formatted = text
                    if re.match(r'^(meta description|meta keywords|img alt tag|image alt text|date|category|slug)\s*:', raw, re.I): continue
                    tag = 'h2' if style in ('heading1', 'heading2', 'heading 1', 'heading 2') else 'h3' if style in ('heading3', 'heading 3') else 'p'
                    body.append(f'<{tag}>{formatted}</{tag}>')
                if not body: raise ValueError(f'{doc}: no article content')
                pages.append(dict(kind=kind, slug=slug, date=date, title=title, description=description, category=category, body=''.join(body), images=images, alt=meta.get('image_alt', title)))
    template = (PUBLIC / 'rfid-integration-with-erp-wms-pos-systems' / 'index.html').read_text(encoding='utf-8')
    generated = []
    for p in pages:
        label = {'blog':'Blog','case-studies':'Case studies','portfolio':'Portfolio'}[p['kind']]
        title, desc, slug = esc(p['title']), esc(p['description']), p['slug']
        date = f"{p['date'].day} {p['date']:%B %Y}"
        main = f'<main><section class="hero tx1"><div class="in"><p class="crumb"><a href="../">Home</a> / <a href="../{p["kind"]}/">{label}</a></p><h1>{title}</h1><p><span class="meta">{date}</span></p></div></section><div class="in body"><article class="post">{p["body"]}</article></div></main>'
        page = re.sub(r'<main>.*?</main>', lambda m: main, template, count=1, flags=re.S)
        page = re.sub(r'<title>.*?</title>', lambda m:f'<title>{title} | 2cqr</title>', page, count=1, flags=re.S)
        page = re.sub(r'<meta name="description" content="[^"]*">', lambda m:f'<meta name="description" content="{desc}">', page, count=1)
        # Remove source article metadata rather than publishing misleading canonical or social tags.
        page = re.sub(r'<meta (?:name="keywords"|property="og:[^"]*"|name="twitter:card")[^>]*>|<link rel="canonical"[^>]*>', '', page)
        page = page.replace('</head>', f'<link rel="canonical" href="https://2cqr.in/{slug}/"></head>', 1)
        path = PUBLIC / slug / 'index.html'; path.parent.mkdir(); path.write_text(page, encoding='utf-8'); generated.append(path.relative_to(PUBLIC).as_posix())
        for name, data in p['images']:
            dest = PUBLIC / 'img' / 'generated' / name; dest.parent.mkdir(parents=True, exist_ok=True); dest.write_bytes(data); generated.append(dest.relative_to(PUBLIC).as_posix())
        listing = PUBLIC / p['kind'] / 'index.html'; listing_text = listing.read_text(encoding='utf-8')
        img = f'<img loading="lazy" src="../img/generated/{esc(p["images"][0][0])}" alt="{esc(p["alt"])}">' if p['images'] else ''
        card = f'<a class="card cov" data-c="{esc(p["category"])}" href="../{slug}/">{img}<strong>{title}</strong><small>{date}</small></a>'
        marker = '<div class="cards" id="posts">' if p['kind']=='blog' else '<div class="cards">'
        if marker not in listing_text: raise ValueError(f'Cannot find listing in {listing}')
        listing.write_text(listing_text.replace(marker, marker+card, 1), encoding='utf-8')
        print(f'Generated {p["kind"]}: /{slug}/')
    (PUBLIC / '.2cqr-generated-local.json').write_text(json.dumps(generated), encoding='utf-8')
    print(f'Generated {len(pages)} document(s).')

if __name__ == '__main__':
    try: generate()
    except (ValueError, KeyError, OSError, zipfile.BadZipFile, ET.ParseError) as e:
        print(f'Content generation failed: {e}', file=sys.stderr); sys.exit(1)
