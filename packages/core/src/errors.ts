export interface ContractError {
  name: string;
  message: string;
  movedAssets: string;
  nextAction: string;
}

const ERRORS: Record<string, ContractError> = {
  BadState: {
    name: 'BadState',
    message: 'This action is not available in the current state.',
    movedAssets: 'none',
    nextAction: 'Refresh the page to see the latest state.',
  },
  NotSeller: {
    name: 'NotSeller',
    message: 'Only the seller can do this.',
    movedAssets: 'none',
    nextAction: 'Connect the seller wallet.',
  },
  NotBuyer: {
    name: 'NotBuyer',
    message: 'Only the buyer can do this.',
    movedAssets: 'none',
    nextAction: 'Connect the buyer wallet.',
  },
  NotReviewer: {
    name: 'NotReviewer',
    message: 'Only the reviewer can do this.',
    movedAssets: 'none',
    nextAction: 'Connect the reviewer wallet.',
  },
  NotParty: {
    name: 'NotParty',
    message: 'You are not a party to this handover.',
    movedAssets: 'none',
    nextAction: 'Check you are connected with the right wallet.',
  },
  TooEarly: {
    name: 'TooEarly',
    message: 'It is too early for this action. The deadline has not passed.',
    movedAssets: 'none',
    nextAction: 'Wait until the deadline.',
  },
  TooLate: {
    name: 'TooLate',
    message: 'The deadline for this action has passed.',
    movedAssets: 'none',
    nextAction: 'Refresh the page to see what options are available.',
  },
  BadRound: {
    name: 'BadRound',
    message: 'A newer version was submitted. Review it again.',
    movedAssets: 'none',
    nextAction: 'Go to the review page to see the latest submission.',
  },
  BadFingerprint: {
    name: 'BadFingerprint',
    message: 'The site changed after it was submitted. Nothing was charged.',
    movedAssets: 'none',
    nextAction: 'The seller needs to submit again.',
  },
  BadWindow: {
    name: 'BadWindow',
    message: 'One of the time windows is outside the allowed range.',
    movedAssets: 'none',
    nextAction: 'Check the deadlines are between 10 minutes and 30 days.',
  },
  BadPrice: {
    name: 'BadPrice',
    message: 'The price is outside the allowed range.',
    movedAssets: 'none',
    nextAction: 'Set a price within the contract limits.',
  },
  BadAddress: {
    name: 'BadAddress',
    message: 'One of the addresses is invalid (zero address).',
    movedAssets: 'none',
    nextAction: 'Check all addresses are correct.',
  },
  NotCircuit: {
    name: 'NotCircuit',
    message: 'The NFT contract is not a recognised TapeOut Processor.',
    movedAssets: 'none',
    nextAction: 'Use a valid Circuit NFT address.',
  },
  NotOpened: {
    name: 'NotOpened',
    message: 'This handover does not exist.',
    movedAssets: 'none',
    nextAction: 'Check the handover ID.',
  },
  NotHolder: {
    name: 'NotHolder',
    message: 'You do not hold the Circuit NFT.',
    movedAssets: 'none',
    nextAction: 'The NFT must be in your wallet or in the contract.',
  },
  NotApproved: {
    name: 'NotApproved',
    message: 'The contract is not approved to move the NFT.',
    movedAssets: 'none',
    nextAction: 'Approve the contract to transfer your Circuit NFT.',
  },
  ActiveDealExists: {
    name: 'ActiveDealExists',
    message: 'There is already an active handover for this site.',
    movedAssets: 'none',
    nextAction: 'Complete or cancel the existing handover first.',
  },
  ContainerMismatch: {
    name: 'ContainerMismatch',
    message: 'The container does not match the NFT.',
    movedAssets: 'none',
    nextAction: 'Check the NFT address and token ID.',
  },
  FundingShortfall: {
    name: 'FundingShortfall',
    message: 'Not enough USDC was received. This can happen with fee-on-transfer tokens.',
    movedAssets: 'none',
    nextAction: 'Ensure you have enough USDC including any transfer fees.',
  },
  NoManifest: {
    name: 'NoManifest',
    message: 'The site has no manifest file.',
    movedAssets: 'none',
    nextAction: 'Publish a manifest to the site container.',
  },
  TooManyFiles: {
    name: 'TooManyFiles',
    message: 'The site has too many files for on-chain fingerprinting.',
    movedAssets: 'none',
    nextAction: 'Reduce the number of files in the container.',
  },
  FileTooLarge: {
    name: 'FileTooLarge',
    message: 'A file in the container is too large.',
    movedAssets: 'none',
    nextAction: 'Reduce the file size.',
  },
  ContentHashMismatch: {
    name: 'ContentHashMismatch',
    message: 'A file hash does not match the registry.',
    movedAssets: 'none',
    nextAction: 'The site may have been modified. Re-verify.',
  },
  PermitFailed: {
    name: 'PermitFailed',
    message: 'The USDC permit signature was rejected.',
    movedAssets: 'none',
    nextAction: 'Try funding without permit (standard approval).',
  },
  NoteTooLong: {
    name: 'NoteTooLong',
    message: 'The note is too long (max 1000 bytes).',
    movedAssets: 'none',
    nextAction: 'Shorten your note.',
  },
  CorrectionsExhausted: {
    name: 'CorrectionsExhausted',
    message: 'The maximum number of correction rounds has been reached.',
    movedAssets: 'none',
    nextAction: 'Accept or raise a dispute.',
  },
  NftNotInCustody: {
    name: 'NftNotInCustody',
    message: 'The NFT is not held by the contract.',
    movedAssets: 'none',
    nextAction: 'The NFT may have been returned. Refresh to check.',
  },
  TransferFailed: {
    name: 'TransferFailed',
    message: 'A token transfer failed.',
    movedAssets: 'none',
    nextAction: 'The receiving address may be blocked by USDC. Try changing your payout address.',
  },
};

export function decodeContractError(errorName: string): ContractError {
  return ERRORS[errorName] ?? {
    name: errorName,
    message: 'The transaction failed and nothing moved.',
    movedAssets: 'unknown',
    nextAction: 'Check the transaction for details.',
  };
}

export function decodeRevertReason(data: string): ContractError | null {
  if (!data || data === '0x') return null;

  if (data.includes('Pausable: paused') || data.includes('paused')) {
    return {
      name: 'USDCPaused',
      message: 'USDC is currently paused. No transfers can be processed.',
      movedAssets: 'none',
      nextAction: 'Wait for USDC to be unpaused.',
    };
  }

  if (data.includes('Blacklistable: account is blacklisted') || data.includes('blacklisted')) {
    return {
      name: 'USDCBlacklisted',
      message: 'An address in this transaction is blocked by USDC.',
      movedAssets: 'none',
      nextAction: 'Change your payout or refund address.',
    };
  }

  for (const [name, error] of Object.entries(ERRORS)) {
    if (data.includes(name)) return error;
  }

  return null;
}

export const ERROR_CATALOGUE = ERRORS;
