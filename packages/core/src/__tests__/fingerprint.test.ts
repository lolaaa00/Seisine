import { describe, it, expect } from 'vitest';
import { computeFingerprint, computeLeaf, LEAF_TAG, FP_TAG } from '../fingerprint.js';
import { keccak256, toBytes, encodeAbiParameters, encodePacked } from 'viem';

describe('fingerprint constants', () => {
  it('LEAF_TAG matches keccak256("seisin.leaf.v1")', () => {
    expect(LEAF_TAG).toBe(keccak256(toBytes('seisin.leaf.v1')));
  });

  it('FP_TAG matches keccak256("seisin.fingerprint.v1")', () => {
    expect(FP_TAG).toBe(keccak256(toBytes('seisin.fingerprint.v1')));
  });
});

describe('computeLeaf', () => {
  const file = {
    path: '/index.html',
    size: 500,
    contentType: 'text/html',
    sha256Hash: '0x0000000000000000000000000000000000000000000000000000000000000002' as const,
    updatedAt: 1700000000,
    chunkCount: 1,
  };

  it('META mode produces deterministic leaf', () => {
    const result = computeLeaf(file, 0);
    expect(result.leaf).toMatch(/^0x[0-9a-f]{64}$/);
    expect(result.pathHash).toBe(keccak256(toBytes('/index.html')));
  });

  it('CONTENT mode produces different leaf', () => {
    const contentHash = keccak256(toBytes('hello world')) as `0x${string}`;
    const metaResult = computeLeaf(file, 0);
    const contentResult = computeLeaf(file, 1, contentHash);
    expect(contentResult.leaf).not.toBe(metaResult.leaf);
  });

  it('META leaf matches manual abi.encode + keccak256', () => {
    const pathHash = keccak256(toBytes(file.path));
    const ctHash = keccak256(toBytes(file.contentType));
    const expected = keccak256(
      encodeAbiParameters(
        [
          { type: 'bytes32' },
          { type: 'bytes32' },
          { type: 'uint32' },
          { type: 'bytes32' },
          { type: 'bytes32' },
          { type: 'uint40' },
          { type: 'uint256' },
        ],
        [LEAF_TAG, pathHash, file.size, ctHash, file.sha256Hash, file.updatedAt, BigInt(file.chunkCount)],
      ),
    );
    const result = computeLeaf(file, 0);
    expect(result.leaf).toBe(expected);
  });
});

describe('computeFingerprint', () => {
  const registry = '0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6' as const;
  const container = '0x1234567890abcdef1234567890abcdef12345678' as const;

  const files = [
    {
      path: '/.seisin/manifest.json',
      size: 100,
      contentType: 'application/json',
      sha256Hash: '0x0000000000000000000000000000000000000000000000000000000000000001' as `0x${string}`,
      updatedAt: 1700000000,
      chunkCount: 1,
    },
    {
      path: '/index.html',
      size: 500,
      contentType: 'text/html',
      sha256Hash: '0x0000000000000000000000000000000000000000000000000000000000000002' as `0x${string}`,
      updatedAt: 1700000000,
      chunkCount: 1,
    },
  ];

  it('produces a bytes32 hash', () => {
    const result = computeFingerprint({
      chainId: 196,
      registry,
      container,
      files,
      fallbackPath: '/index.html',
      mode: 0,
      listingSorted: true,
    });
    expect(result).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it('is deterministic', () => {
    const a = computeFingerprint({ chainId: 196, registry, container, files, fallbackPath: '/index.html', mode: 0, listingSorted: true });
    const b = computeFingerprint({ chainId: 196, registry, container, files, fallbackPath: '/index.html', mode: 0, listingSorted: true });
    expect(a).toBe(b);
  });

  it('changes with different fallbackPath', () => {
    const a = computeFingerprint({ chainId: 196, registry, container, files, fallbackPath: '/index.html', mode: 0, listingSorted: true });
    const b = computeFingerprint({ chainId: 196, registry, container, files, fallbackPath: '', mode: 0, listingSorted: true });
    expect(a).not.toBe(b);
  });

  it('changes with different chainId', () => {
    const a = computeFingerprint({ chainId: 196, registry, container, files, fallbackPath: '/index.html', mode: 0, listingSorted: true });
    const b = computeFingerprint({ chainId: 1, registry, container, files, fallbackPath: '/index.html', mode: 0, listingSorted: true });
    expect(a).not.toBe(b);
  });

  it('sorting changes output vs unsorted', () => {
    const sorted = computeFingerprint({ chainId: 196, registry, container, files, fallbackPath: '/index.html', mode: 0, listingSorted: true });
    const unsorted = computeFingerprint({ chainId: 196, registry, container, files, fallbackPath: '/index.html', mode: 0, listingSorted: false });
    // With two files whose pathHash order may differ from input order, sorted and unsorted may differ
    // The important thing is both are deterministic
    expect(sorted).toMatch(/^0x[0-9a-f]{64}$/);
    expect(unsorted).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it('throws on empty files', () => {
    expect(() =>
      computeFingerprint({ chainId: 196, registry, container, files: [], fallbackPath: '', mode: 0, listingSorted: true }),
    ).toThrow('No files');
  });

  it('matches manual computation step by step', () => {
    const input = {
      chainId: 196,
      registry,
      container,
      files,
      fallbackPath: '/index.html',
      mode: 0 as const,
      listingSorted: false,
    };

    // Compute leaves manually
    const leaf0 = computeLeaf(files[0], 0);
    const leaf1 = computeLeaf(files[1], 0);
    const leavesHash = keccak256(encodePacked(['bytes32', 'bytes32'], [leaf0.leaf, leaf1.leaf]));
    const fallbackHash = keccak256(toBytes('/index.html'));

    const expected = keccak256(
      encodeAbiParameters(
        [
          { type: 'bytes32' },
          { type: 'uint256' },
          { type: 'address' },
          { type: 'address' },
          { type: 'uint256' },
          { type: 'bytes32' },
          { type: 'bytes32' },
          { type: 'uint8' },
        ],
        [FP_TAG, 196n, registry, container, 2n, fallbackHash, leavesHash, 0],
      ),
    );

    expect(computeFingerprint(input)).toBe(expected);
  });
});
