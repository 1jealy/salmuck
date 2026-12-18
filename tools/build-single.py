# Builds salmuck-single.html: three.js bundled in, the four models inlined as data URLs.
# Opens straight from disk with no network (web fonts fall back to system fonts).
# usage: python3 tools/build-single.py <folder with node_modules/esbuild and node_modules/three (0.170.0)>
import base64, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.abspath(sys.argv[1])
s = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
a = s.index('<script type="module">'); b = s.index('</script>', a)
open(os.path.join(D, 'entry.mjs'), 'w', encoding='utf-8').write(s[a + len('<script type="module">'):b])
subprocess.run([os.path.join(D, 'node_modules/.bin/esbuild'), 'entry.mjs', '--bundle', '--format=esm', '--target=es2022',
                '--minify', '--legal-comments=none', '--outfile=bundle.js'], check=True, cwd=D)
bun = open(os.path.join(D, 'bundle.js'), encoding='utf-8').read().replace('</script', '<\\/script')
s = s[:a] + '<script type="module">' + bun + s[b:]
s = re.sub(r'<script type="importmap">.*?</script>\s*', '', s, flags=re.S)
urls = {n: 'data:model/gltf-binary;base64,' + base64.b64encode(open(os.path.join(ROOT, 'models', n + '.glb'), 'rb').read()).decode()
        for n in ['battery', 'chamber', 'parts', 'earth']}
t = '<script type="application/json" id="model-urls">{}</script>'
assert s.count(t) == 1
s = s.replace(t, '<script type="application/json" id="model-urls">' + json.dumps(urls) + '</script>')
out = os.path.join(ROOT, 'salmuck-single.html')
open(out, 'w', encoding='utf-8').write(s)
print(out, len(s) // 1024, 'KB')
