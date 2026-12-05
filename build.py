from pathlib import Path
p=Path(__file__).resolve().parent
s=(p/'index.html').read_text(encoding='utf-8')
s=s.replace('<link rel="stylesheet" href="style.css">','<style>'+(p/'style.css').read_text(encoding='utf-8')+'</style>')
for f in ['engine.js','app.js']: s=s.replace('<script src="'+f+'"></script>','<script>'+(p/f).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>')
for tag in ['<link rel="manifest" href="manifest.webmanifest">','<link rel="icon" href="icon.svg">','<link rel="apple-touch-icon" href="icon-192.png">']: s=s.replace(tag,'')
s=s.replace("if (HTTP && 'serviceWorker' in navigator)","if (false && HTTP && 'serviceWorker' in navigator)")
(p/'Wellington.html').write_text(s,encoding='utf-8')
