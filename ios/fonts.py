# ゲームで使っている文字だけを入れた、小さいフォントを作る（文章を 大きく変えたときだけ）
#   pip install fonttools brotli
#   python ios/fonts.py 元のフォントのフォルダ      … Google Fonts（github.com/google/fonts の ofl/）の .ttf を入れておく
import glob, os, subprocess, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'ios/web/fonts')
SRC = {'klee-400': 'KleeOne-Regular', 'klee-600': 'KleeOne-SemiBold', 'zen-500': 'ZenKakuGothicNew-Medium', 'zen-700': 'ZenKakuGothicNew-Bold', 'shippori-700': 'ShipporiMinchoB1-Bold', 'shippori-800': 'ShipporiMinchoB1-ExtraBold'}
chars = set()
for f in glob.glob(ROOT + '/js/*.js') + [ROOT + '/index.html', ROOT + '/style.css', ROOT + '/ios/web/app.js', ROOT + '/ios/build.mjs']:
    chars |= set(open(f, encoding='utf-8').read())
for a, b in [(0x20, 0x7e), (0x3000, 0x301f), (0x3041, 0x3096), (0x30a1, 0x30fc), (0xff01, 0xff5e)]:
    chars |= {chr(c) for c in range(a, b + 1)}
text = os.path.join(OUT, 'chars.txt')
open(text, 'w', encoding='utf-8').write(''.join(sorted(c for c in chars if ord(c) >= 32)))
for out, src in SRC.items():
    o = f'{OUT}/{out}.woff2'
    subprocess.run([sys.executable, '-m', 'fontTools.subset', f'{sys.argv[1]}/{src}.ttf', '--text-file=' + text, '--flavor=woff2', '--output-file=' + o, '--layout-features=*', '--name-IDs=*', '--no-hinting'], check=True)
    print(out, os.path.getsize(o) // 1024, 'KB')
