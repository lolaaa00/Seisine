import Ajv, { type ValidateFunction } from 'ajv';
import schema from '../schema/manifest.v1.schema.json' with { type: 'json' };
import type { Manifest, FileEntry } from './types.js';
import { MANIFEST_PATH } from './config.js';

const ajv = new Ajv({ strict: true, allErrors: true });
const validate: ValidateFunction<Manifest> = ajv.compile<Manifest>(schema);

export interface ValidationResult {
  rule: string;
  severity: 'blocking' | 'warning';
  ok: boolean;
  detail: string;
}

const EXTENSION_CONTENT_TYPES: Record<string, string> = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  json: 'application/json',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  woff2: 'font/woff2',
  txt: 'text/plain',
  ico: 'image/x-icon',
};

function getExtension(path: string): string {
  const dot = path.lastIndexOf('.');
  if (dot === -1) return '';
  return path.slice(dot + 1).toLowerCase();
}

export function validateManifest(
  manifest: unknown,
  registryFiles: FileEntry[],
  fallbackPath: string,
  maxFiles: number,
): ValidationResult[] {
  const results: ValidationResult[] = [];

  // M01: JSON schema validation
  const schemaOk = validate(manifest);
  results.push({
    rule: 'M01',
    severity: 'blocking',
    ok: !!schemaOk,
    detail: schemaOk ? 'Schema validates.' : `Schema errors: ${ajv.errorsText(validate.errors)}`,
  });
  if (!schemaOk) return results;

  // Ajv narrows `manifest` after validation but TS can't see through the guard
  const m: Manifest = manifest as unknown as Manifest;

  // M02: file set matches registry exactly
  const manifestPaths = new Set(m.files.map((f) => f.path));
  manifestPaths.add(MANIFEST_PATH);
  const registryPaths = new Set(registryFiles.map((f) => f.path));
  const missing = [...manifestPaths].filter((p) => !registryPaths.has(p));
  const extra = [...registryPaths].filter((p) => !manifestPaths.has(p));
  const m02ok = missing.length === 0 && extra.length === 0;
  results.push({
    rule: 'M02',
    severity: 'blocking',
    ok: m02ok,
    detail: m02ok
      ? 'File set matches registry.'
      : `Missing: [${missing.join(', ')}], Extra: [${extra.join(', ')}]`,
  });

  // M03: path validation
  const pathPattern = /^\/[a-z0-9._/-]{1,198}$/;
  const lowerPaths = new Map<string, string>();
  let m03ok = true;
  let m03detail = 'All paths valid.';
  for (const f of m.files) {
    if (!pathPattern.test(f.path) || f.path.includes('..') || f.path.includes('//') || f.path.endsWith('/')) {
      m03ok = false;
      m03detail = `Invalid path: ${f.path}`;
      break;
    }
    const lower = f.path.toLowerCase();
    if (lowerPaths.has(lower)) {
      m03ok = false;
      m03detail = `Case-insensitive duplicate: ${f.path} vs ${lowerPaths.get(lower)}`;
      break;
    }
    lowerPaths.set(lower, f.path);
  }
  results.push({ rule: 'M03', severity: 'blocking', ok: m03ok, detail: m03detail });

  // M04: entry in files with role page, fallbackPath matches
  const entryFile = m.files.find((f) => f.path === m.site.entry);
  const m04ok =
    !!entryFile &&
    entryFile.role === 'page' &&
    (fallbackPath === '' || fallbackPath === m.site.entry);
  results.push({
    rule: 'M04',
    severity: 'blocking',
    ok: m04ok,
    detail: m04ok ? 'Entry point valid.' : `Entry ${m.site.entry} not found as page or fallback mismatch.`,
  });

  // M05: metadata matches (L1)
  const regMap = new Map(registryFiles.map((f) => [f.path, f]));
  let m05ok = true;
  let m05detail = 'All metadata matches.';
  for (const f of m.files) {
    const reg = regMap.get(f.path);
    if (!reg) continue;
    if (f.bytes !== reg.size || f.contentType !== reg.contentType || f.sha256 !== reg.sha256) {
      m05ok = false;
      m05detail = `Metadata mismatch for ${f.path}`;
      break;
    }
  }
  results.push({ rule: 'M05', severity: 'blocking', ok: m05ok, detail: m05detail });

  // M07: content type matches extension
  let m07ok = true;
  let m07detail = 'All content types match extensions.';
  for (const f of m.files) {
    const ext = getExtension(f.path);
    const expected = EXTENSION_CONTENT_TYPES[ext];
    if (!expected) {
      m07ok = false;
      m07detail = `Unknown extension: ${ext} for ${f.path}`;
      break;
    }
    if (f.contentType !== expected) {
      m07ok = false;
      m07detail = `Content type mismatch for ${f.path}: expected ${expected}, got ${f.contentType}`;
      break;
    }
  }
  results.push({ rule: 'M07', severity: 'blocking', ok: m07ok, detail: m07detail });

  // M08: file count and size limits
  const totalBytes = m.files.reduce((sum, f) => sum + f.bytes, 0);
  const m08ok = m.files.length + 1 <= maxFiles && totalBytes <= 1_200_000;
  results.push({
    rule: 'M08',
    severity: 'blocking',
    ok: m08ok,
    detail: m08ok ? `${m.files.length + 1} files, ${totalBytes} bytes.` : `Too many files or too large.`,
  });

  return results;
}
