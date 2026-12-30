import json, shutil, subprocess, sys, tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d:
 t=Path(d)
 for name in ['scripts/generate_content.py','public/rfid-integration-with-erp-wms-pos-systems/index.html','public/blog/index.html','public/case-studies/index.html','public/portfolio/index.html']:
  dest=t/name; dest.parent.mkdir(parents=True,exist_ok=True); shutil.copy2(root/name,dest)
 for kind in ['blog','case-studies','portfolio']:
  folder=t/'content'/kind; folder.mkdir(parents=True)
  shutil.copy2(root/'tests/fixtures/conveyor.docx',folder/'sample.docx')
  (folder/'sample.json').write_text(json.dumps({'slug':'test-'+kind,'date':'2026-12-30','description':'A test of the document importer.','category':'Technology'}))
 run=subprocess.run([sys.executable,str(t/'scripts/generate_content.py')],capture_output=True,text=True)
 assert run.returncode==0, run.stderr
 generated=json.loads((t/'public/.2cqr-generated-local.json').read_text(encoding='utf8'))
 assert all('test-'+kind+'/index.html' in generated and 'img/generated/test-'+kind+'-1.png' in generated for kind in ['blog','case-studies','portfolio'])
 for kind in ['blog','case-studies','portfolio']:
  article=(t/'public'/('test-'+kind)/'index.html').read_text(encoding='utf8')
  listing=(t/'public'/kind/'index.html').read_text(encoding='utf8')
  assert 'RFID Conveyor Systems: Applications Across 10 Industries' in article
  assert 'What Is an RFID Conveyor System?' in article
  assert '../test-'+kind+'/' in listing
  assert (t/'public/img/generated'/('test-'+kind+'-1.png')).exists()
 (t/'content/blog/sample.json').unlink()
 failed=subprocess.run([sys.executable,str(t/'scripts/generate_content.py')],capture_output=True,text=True)
 assert failed.returncode != 0 and 'Date: YYYY-MM-DD' in failed.stderr
 print(run.stdout.strip()); print('Verified article content, images, all three listings, and missing date rejection.')
