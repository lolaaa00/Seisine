import { encodeAbiParameters, keccak256, toBytes, encodePacked } from 'viem';
import type { Address, Hex32 } from './types.js';

export const LEAF_TAG = keccak256(toBytes('seisin.leaf.v1'));
export const FP_TAG = keccak256(toBytes('seisin.fingerprint.v1'));

export interface FileInfo {
  path: string;
  size: number;
  contentType: string;
  sha256Hash: Hex32;
  updatedAt: number;
  chunkCount: number;
}

export interface FingerprintInput {
  chainId: number;
  registry: Address;
  container: Address;
  files: FileInfo[];
  fallbackPath: string;
  mode: 0 | 1; // 0 = META, 1 = CONTENT
  listingSorted: boolean;
  contentHashes?: Hex32[]; // required for CONTENT mode, same order as files
}

export interface LeafData {
  leaf: Hex32;
  pathHash: Hex32;
}

export function computeLeaf(file: FileInfo, mode: 0 | 1, contentHash?: Hex32): LeafData {
  const pathHash = keccak256(toBytes(file.path)) as Hex32;
  const ctHash = keccak256(toBytes(file.contentType));

  let leaf: Hex32;
  if (mode === 0) {
    leaf = keccak256(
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
    ) as Hex32;
  } else {
    if (!contentHash) throw new Error('contentHash required for CONTENT mode');
    leaf = keccak256(
      encodeAbiParameters(
        [
          { type: 'bytes32' },
          { type: 'bytes32' },
          { type: 'uint32' },
          { type: 'bytes32' },
          { type: 'bytes32' },
          { type: 'uint40' },
          { type: 'uint256' },
          { type: 'bytes32' },
        ],
        [LEAF_TAG, pathHash, file.size, ctHash, file.sha256Hash, file.updatedAt, BigInt(file.chunkCount), contentHash],
      ),
    ) as Hex32;
  }

  return { leaf, pathHash };
}

export function computeFingerprint(input: FingerprintInput): Hex32 {
  const { chainId, registry, container, files, fallbackPath, mode, listingSorted, contentHashes } = input;
  const n = files.length;
  if (n === 0) throw new Error('No files');

  const leaves: LeafData[] = files.map((file, i) =>
    computeLeaf(file, mode, contentHashes?.[i]),
  );

  if (listingSorted) {
    leaves.sort((a, b) => {
      if (a.pathHash < b.pathHash) return -1;
      if (a.pathHash > b.pathHash) return 1;
      return 0;
    });
  }

  const packed = encodePacked(
    leaves.map(() => 'bytes32' as const),
    leaves.map((l) => l.leaf),
  );
  const leavesHash = keccak256(packed);
  const fallbackHash = keccak256(toBytes(fallbackPath));

  return keccak256(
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
      [FP_TAG, BigInt(chainId), registry, container, BigInt(n), fallbackHash, leavesHash, mode],
    ),
  ) as Hex32;
}
