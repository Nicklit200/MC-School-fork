import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-ignore plain module shared with the dev and e2e servers
import { KOLYN_RUNTIME_PERMISSIONS, kolynRuntimeCsp } from '../../../../kolynRuntimeHeaders.mjs';

const root = join(__dirname, '../../../..');
const lib = join(root, 'public/kolyn-runtime/v1/lib');
const manifest = JSON.parse(readFileSync(join(lib, 'manifest.json'), 'utf8')) as { runtime: string; libraries: Record<string, string>; files: Record<string, string> };
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')) as { packages: Record<string, { version: string }> };
const sha = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

describe('Kolyn runtime v1', () => {
  it('ships exactly the pinned library files (run scripts/sync-kolyn-runtime.mjs after an upgrade)', () => {
    expect(manifest.runtime).toBe('1');
    expect(Object.keys(manifest.files).length).toBeGreaterThan(20);
    for (const [file, hash] of Object.entries(manifest.files)) { expect(existsSync(join(lib, file)), file).toBe(true); expect(sha(join(lib, file)), file).toBe(hash); }
    for (const [name, version] of Object.entries(manifest.libraries)) {
      expect(lock.packages['node_modules/' + name].version, name).toBe(version);
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });
  it('loads nothing from outside its own folder', () => {
    const html = readFileSync(join(root, 'public/kolyn-runtime/v1/runner.html'), 'utf8');
    const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]);
    expect(urls).toEqual(['base.css', 'lib/acorn.js', 'runner.js']);
    const runner = readFileSync(join(root, 'public/kolyn-runtime/v1/runner.js'), 'utf8');
    expect(runner).not.toMatch(/https?:\/\/(?!www\.w3\.org\/)/);
    expect(runner).not.toMatch(/\beval\s*\(|new Function\b/);
    expect(runner).toContain("window.origin !== 'null'");
  });
  it('is served by nginx with the same policy the tests run against', () => {
    const nginx = readFileSync(join(root, 'nginx.conf.template'), 'utf8');
    const start = nginx.indexOf('location ^~ /kolyn-runtime/'), block = nginx.slice(start, nginx.indexOf('\n    }', start));
    expect(start).toBeGreaterThan(0);
    expect(block).toContain(`add_header Content-Security-Policy "${kolynRuntimeCsp('https://$host http://$host')}" always;`);
    expect(block).toContain(`add_header Permissions-Policy "${KOLYN_RUNTIME_PERMISSIONS}" always;`);
    expect(block).toContain('add_header X-Frame-Options "SAMEORIGIN" always;');
    const csp = kolynRuntimeCsp('https://$host http://$host');
    expect(csp.startsWith('sandbox allow-scripts;')).toBe(true);
    for (const required of ["default-src 'none'", "connect-src 'none'", "frame-src 'none'", "form-action 'none'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'self'"]) expect(csp).toContain(required);
    for (const forbidden of ['allow-same-origin', 'allow-top-navigation', 'allow-popups', 'allow-forms', 'allow-downloads', 'unsafe-eval', '*', 'https:']) expect(csp.replaceAll('https://$host', '')).not.toContain(forbidden);
    // The school app itself still refuses to be framed and only frames its own origin.
    expect(nginx).toContain("frame-src 'self' blob:; frame-ancestors 'none'");
  });
  it('the host frame never asks for more than allow-scripts', () => {
    const sandbox = readFileSync(join(root, 'src/features/online-classes/generatedApp/sandbox.ts'), 'utf8');
    expect(sandbox.match(/setAttribute\('sandbox', '([^']*)'\)/)?.[1]).toBe('allow-scripts');
    expect(sandbox).not.toMatch(/srcdoc|innerHTML|new Function|eval\(/);
  });
});
