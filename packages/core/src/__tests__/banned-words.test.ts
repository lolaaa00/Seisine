import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BANNED_PATTERNS = [
  /\bsecure\b/i,
  /\bguaranteed?\b/i,
  /\btrustless\b/i,
  /\baudited\b/i,
  /\bexclusive ownership\b/i,
  /\bfully decentralised\b/i,
  /\b100% safe\b/i,
];

const ALLOWED_EXCEPTIONS = [
  /not been independently audited/i,
  /has not been.*audited/i,
  /not.*audited/i,
  /does not guarantee/i,
  /cannot guarantee/i,
  /no guarantee/i,
  /ReentrancyGuard/,
];

function collectFiles(dir: string, exts: string[]): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (entry === 'node_modules' || entry === 'dist' || entry === '.git') continue;
    const st = statSync(full);
    if (st.isDirectory()) {
      files.push(...collectFiles(full, exts));
    } else if (exts.includes(extname(full))) {
      files.push(full);
    }
  }
  return files;
}

describe('banned-word lint (§3.9)', () => {
  const webSrc = join(fileURLToPath(import.meta.url), '../../../../../apps/web/src');
  const files = collectFiles(webSrc, ['.ts', '.tsx', '.css']);

  it('finds source files', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const file of files) {
    it(`${file.replace(webSrc, 'apps/web/src')} has no banned phrases`, () => {
      const content = readFileSync(file, 'utf-8');
      const lines = content.split('\n');
      const violations: string[] = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        for (const pattern of BANNED_PATTERNS) {
          if (pattern.test(line)) {
            const isAllowed = ALLOWED_EXCEPTIONS.some((exc) => exc.test(line));
            if (!isAllowed) {
              violations.push(`Line ${i + 1}: "${line.trim()}" matches ${pattern}`);
            }
          }
        }
      }

      expect(violations, violations.join('\n')).toHaveLength(0);
    });
  }
});
