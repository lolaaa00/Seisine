export const PRODUCT_NAME = 'Seisin';
export const PRODUCT_TAGLINE = 'Delivered means yours.';

export const XLAYER_CHAIN_ID = 196;

export const ADDRESSES = {
  factory: '0x1f09DAeFA827f02CBb40967cc91b259763760761' as const,
  opener: '0x536adD8F30f03b69f6fbF29d425A816A0dC50106' as const,
  registry: '0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6' as const,
  domainBinding: '0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9' as const,
  usdc: '0xB6CEceAB302E2E4948951eE7843FC24E92933061' as const,
} as const;

export const EXPECTED_IMPLEMENTATIONS = {
  registry: '0xa85c4143d1d4a77f54b8e4ecc9e6d1418afea45f' as const,
  domainBinding: '0x5ebf29b80789e548907c707530c3c7607c4347df' as const,
} as const;

export const ERC1967_IMPLEMENTATION_SLOT =
  '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc' as const;

export const MANIFEST_PATH = '/.seisin/manifest.json';

export const USDC_DECIMALS = 6;
export const OPERATOR_TTL_MAX = 2592000; // 30 days in seconds
