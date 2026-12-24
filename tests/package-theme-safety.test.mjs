import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const packageScript = fs.readFileSync(new URL('../scripts/package-theme.py', import.meta.url), 'utf8');

test('distribution packaging excludes and rejects Windows executables and shortcut files', () => {
  assert.match(packageScript, /\{[^}]*'\.exe'[^}]*'\.lnk'[^}]*\}/);
  assert.match(packageScript, /if any\(PurePosixPath\(name\)\.suffix\.lower\(\) in \{'\.exe', '\.lnk'\} for name in names\)/);
});
