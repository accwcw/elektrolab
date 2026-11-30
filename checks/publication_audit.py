"""Fail closed on unexpected files, modified assets or unsafe publication changes."""
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
ALLOWED = {
    '.gitattributes', '.gitignore', '.nojekyll', 'README.md', 'SECURITY.md', 'package.json',
    'index.html', 'favicon.svg', 'style.css', 'fonts.css', 'lessons.js',
    'main.js', 'simulation.js', 'scene.js', 'social-card.png', 'integrity.json',
    'vendor/three.module.js', 'vendor/OrbitControls.js',
    'vendor/THREE-LICENSE.txt', 'vendor/InterVariable.woff2',
    'vendor/INTER-LICENSE.txt', 'checks/publication_audit.py',
    'tests/simulation.test.js', '.github/workflows/public-release-audit.yml',
    '.github/CODEOWNERS',
}

def check(condition, message):
    if not condition:
        raise SystemExit(message)

actual = {p.relative_to(ROOT).as_posix() for p in ROOT.rglob('*')
          if p.is_file() and '.git' not in p.relative_to(ROOT).parts}
check(actual == ALLOWED, 'Unexpected or missing files in publication.')
manifest = json.loads((ROOT / 'integrity.json').read_text(encoding='utf-8'))
check(set(manifest) == ALLOWED - {'integrity.json'}, 'Incomplete integrity manifest.')
for name, expected in manifest.items():
    p = ROOT / name
    check(not p.is_symlink(), f'Symbolic links are not allowed: {name}')
    check(hashlib.sha256(p.read_bytes()).hexdigest() == expected,
          f'Integrity check failed: {name}')

sensitive_patterns = [
    r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',
    r'gh[pousr]_[A-Za-z0-9]{24,}', r'github_pat_[A-Za-z0-9_]{20,}',
    r'AKIA[0-9A-Z]{16}', r'[A-Za-z]:[\\/]Users[\\/]',
    r'/home/[a-zA-Z0-9_-]+/',
    r'https?://[^\s"\x27<>]*\.local(?::\d+)?',
    r'https?://(?:10\.(?:\d+\.){2}\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)',
]
for name in ALLOWED:
    if name.endswith(('.woff2', '.png')):
        continue
    data = (ROOT / name).read_text(encoding='utf-8-sig')
    for pattern in sensitive_patterns:
        check(not re.search(pattern, data), f'Sensitive publication content: {name}')

for name in ['main.js', 'scene.js', 'lessons.js', 'simulation.js']:
    data = (ROOT / name).read_text(encoding='utf-8-sig')
    for pattern in [r'\beval\s*\(', r'\bnew\s+Function\s*\(',
                    r'\bfetch\s*\(', r'\bWebSocket\s*\(', r'\.sendBeacon\s*\(']:
        check(not re.search(pattern, data), f'Dynamic execution or network API: {name}')

class PageAudit(HTMLParser):
    def __init__(self):
        super().__init__()
        self.csp = None
        self.scripts = []
        self.in_script = False
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        check(not any(k.lower().startswith('on') for k in attrs), 'Inline event handler.')
        check(tag not in {'iframe', 'object', 'embed', 'form'}, 'Unexpected active element.')
        if tag == 'meta' and attrs.get('http-equiv', '').lower() == 'content-security-policy':
            self.csp = attrs['content']
        if tag == 'script':
            self.in_script = True
            source = attrs.get('src', '')
            check(bool(source) and not urlsplit(source).scheme and not source.startswith('//'),
                  'External or inline script is not allowed.')
            check(source in ALLOWED, 'Script source is not an approved asset.')
            self.scripts.append(source)
        if tag == 'link' and attrs.get('rel') in {'stylesheet', 'preload'}:
            source = attrs.get('href', '')
            check(not urlsplit(source).scheme and not source.startswith('//'),
                  'External runtime resource is not allowed.')
    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_script = False
    def handle_data(self, data):
        check(not self.in_script or not data.strip(), 'Inline script content.')

page = PageAudit()
page.feed((ROOT / 'index.html').read_text(encoding='utf-8'))
check(page.scripts == ['main.js'], 'Unexpected script entry points.')
for policy in ["script-src 'self'", "connect-src 'none'", "object-src 'none'",
               "base-uri 'none'", "form-action 'none'"]:
    check(policy in (page.csp or ''), 'Missing restrictive CSP directive.')
check("'unsafe-eval'" not in page.csp, 'Unsafe script execution policy.')
check("script-src 'self' 'unsafe-inline'" not in page.csp, 'Inline scripts allowed.')
workflow = (ROOT / '.github/workflows/public-release-audit.yml').read_text(encoding='utf-8')
check('persist-credentials: false' in workflow, 'Checkout credentials must not be persisted.')
check('contents: read' in workflow and 'pull_request_target' not in workflow,
      'Workflow permissions or trigger are unsafe.')
for action in re.findall(r'uses:\s*(\S+)', workflow):
    check(bool(re.fullmatch(r'actions/checkout@[0-9a-f]{40}', action)),
          'Every action must be the approved SHA-pinned checkout.')
print(f'PASS: {len(ALLOWED)} allowlisted files, matching integrity, restrictive CSP, read-only CI.')
