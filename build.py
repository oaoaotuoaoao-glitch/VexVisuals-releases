#!/usr/bin/env python3
"""Собирает всю игру в один HTML-файл dist/mirage-strike.html."""
import os
import re

ORDER = ['utils', 'audio', 'textures', 'map', 'skins', 'storage',
         'weapons', 'entities', 'renderer', 'game', 'ui', 'main']


def build():
    root = os.path.dirname(os.path.abspath(__file__))
    read = lambda *p: open(os.path.join(root, *p), encoding='utf-8').read()

    html = read('index.html')
    css = read('css', 'style.css')
    js = '\n'.join('/* ===== js/%s.js ===== */\n' % n + read('js', '%s.js' % n)
                   for n in ORDER)

    html = html.replace('<link rel="stylesheet" href="css/style.css">',
                        '<style>\n' + css + '\n</style>')
    html = re.sub(r'<script src="js/[a-z]+\.js"></script>\s*', '', html)
    html = html.replace('</body>', '<script>\n' + js + '\n</script>\n</body>')
    html = html.replace('<title>VEX: Mirage Strike — HTML FPS</title>',
                        '<title>VEX: Mirage Strike — HTML FPS (однофайловая версия)</title>')

    os.makedirs(os.path.join(root, 'dist'), exist_ok=True)
    out = os.path.join(root, 'dist', 'mirage-strike.html')
    with open(out, 'w', encoding='utf-8') as f:
        f.write(html)
    print('Собрано: %s (%d КБ)' % (out, len(html.encode()) // 1024))


if __name__ == '__main__':
    build()
