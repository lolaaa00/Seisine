import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAccount } from 'wagmi';
import { isAddress, getAddress, parseUnits } from 'viem';
import { SEISIN_ABI } from '@seisin/core';
import { useSeisinAddress } from '../state/contracts';
import { useSeisinTx } from '../hooks/useSeisinTx';
import { Button, DeedPanel, EmptyState, TxError } from '../kit';
import s from './NewHandover.module.css';

const STEPS = ['Site', 'Terms', 'Manifest', 'Pre-flight', 'Open'] as const;
const DAY = 86400;

interface Draft {
  nft: string;
  tokenId: string;
  buyer: string;
  reviewer: string;
  price: string;
  sellerPayout: string;
  buyerRefund: string;
  buyerReceiver: string;
  fundWindow: number;
  submitWindow: number;
  reviewWindow: number;
  correctionWindow: number;
  disputeWindow: number;
  scope: string;
}

const defaultDraft: Draft = {
  nft: '',
  tokenId: '1',
  buyer: '',
  reviewer: '',
  price: '',
  sellerPayout: '',
  buyerRefund: '',
  buyerReceiver: '',
  fundWindow: 7 * DAY,
  submitWindow: 7 * DAY,
  reviewWindow: 5 * DAY,
  correctionWindow: 3 * DAY,
  disputeWindow: 14 * DAY,
  scope: '',
};

function daysFromSeconds(secs: number): number {
  return Math.round(secs / DAY);
}

function StepDots({ current }: { current: number }) {
  return (
    <div className={s.stepIndicator}>
      <span>Step {current + 1} of {STEPS.length}</span>
      {STEPS.map((_, i) => (
        <span
          key={i}
          className={`${s.stepDot} ${i === current ? s.stepDotActive : i < current ? s.stepDotDone : ''}`}
        />
      ))}
    </div>
  );
}

export function NewHandover() {
  const { address, isConnected } = useAccount();
  const seisin = useSeisinAddress();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      const saved = localStorage.getItem('seisin-draft');
      return saved ? { ...defaultDraft, ...JSON.parse(saved) } : { ...defaultDraft };
    } catch {
      return { ...defaultDraft };
    }
  });

  const set = useCallback((key: keyof Draft, value: string | number) => {
    setDraft((d) => {
      const next = { ...d, [key]: value };
      localStorage.setItem('seisin-draft', JSON.stringify(next));
      return next;
    });
  }, []);

  const tx = useSeisinTx();

  function canAdvance(s: number, d: Draft): boolean {
    switch (s) {
      case 0: return isAddress(d.nft) && !!d.tokenId;
      case 1: return isAddress(d.buyer) && isAddress(d.reviewer) && !!d.price && Number(d.price) > 0;
      case 2: return true;
      case 3: return true;
      default: return true;
    }
  }

  const exportDraft = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'seisin-draft.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importDraft = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        setDraft({ ...defaultDraft, ...parsed });
        localStorage.setItem('seisin-draft', JSON.stringify({ ...defaultDraft, ...parsed }));
      } catch { /* ignore bad files */ }
    };
    input.click();
  };

  if (!isConnected) {
    return (
      <div className={s.page}>
        <h1 className={s.title}>Start a handover</h1>
        <EmptyState message="Connect your wallet to begin. You will be the seller: the one who currently holds the site's Circuit NFT." />
      </div>
    );
  }

  const handleOpen = async () => {
    if (!isAddress(draft.buyer) || !isAddress(draft.reviewer) || !isAddress(draft.nft)) return;
    const priceParsed = parseUnits(draft.price, 6);

    const result = await tx.execute({
      address: seisin,
      functionName: 'open',
      args: [
        {
          nft: getAddress(draft.nft),
          tokenId: BigInt(draft.tokenId),
          buyer: getAddress(draft.buyer),
          reviewer: getAddress(draft.reviewer),
          price: priceParsed,
          sellerPayout: draft.sellerPayout ? getAddress(draft.sellerPayout) : address!,
          buyerRefund: draft.buyerRefund ? getAddress(draft.buyerRefund) : getAddress(draft.buyer),
          buyerReceiver: draft.buyerReceiver ? getAddress(draft.buyerReceiver) : getAddress(draft.buyer),
        },
        {
          fundWindow: draft.fundWindow,
          submitWindow: draft.submitWindow,
          reviewWindow: draft.reviewWindow,
          correctionWindow: draft.correctionWindow,
          disputeWindow: draft.disputeWindow,
        },
        draft.scope
          ? (`0x${Array.from(new TextEncoder().encode(draft.scope)).map((b) => b.toString(16).padStart(2, '0')).join('')}` as `0x${string}`)
          : '0x',
      ],
    });
    if (result?.status === 'success') {
      localStorage.removeItem('seisin-draft');
    }
  };

  return (
    <div className={s.page}>
      <div className={s.header}>
        <h1 className={s.title}>Start a handover</h1>
        <StepDots current={step} />
      </div>

      <div className={s.draftActions}>
        <button className={s.draftBtn} onClick={exportDraft}>Export draft</button>
        <button className={s.draftBtn} onClick={importDraft}>Import draft</button>
      </div>

      {step === 0 && (
        <DeedPanel clause="§ 1" title="Site">
          <div className={s.fieldGroup}>
            <label className={s.label}>Circuit NFT address</label>
            <input
              className={s.input}
              placeholder="0x…"
              value={draft.nft}
              onChange={(e) => set('nft', e.target.value)}
            />
            <span className={s.hint}>The TapeOut Processor contract that holds your site's NFT.</span>
            {draft.nft && !isAddress(draft.nft) && (
              <span className={s.error}>Not a valid address</span>
            )}
          </div>
          <div className={s.fieldGroup}>
            <label className={s.label}>Token ID</label>
            <input
              className={s.input}
              placeholder="1"
              value={draft.tokenId}
              onChange={(e) => set('tokenId', e.target.value)}
            />
            <span className={s.hint}>Usually 1 for TapeOut sites.</span>
          </div>
          <div className={s.fieldGroup}>
            <label className={s.label}>Site description (optional)</label>
            <input
              className={s.input}
              placeholder="e.g. Corner Café website"
              value={draft.scope}
              onChange={(e) => set('scope', e.target.value)}
            />
          </div>
        </DeedPanel>
      )}

      {step === 1 && (
        <DeedPanel clause="§ 2" title="Terms">
          <div className={s.fieldGroup}>
            <label className={s.label}>Buyer's wallet address</label>
            <input
              className={s.input}
              placeholder="0x…"
              value={draft.buyer}
              onChange={(e) => set('buyer', e.target.value)}
            />
            {draft.buyer && !isAddress(draft.buyer) && (
              <span className={s.error}>Not a valid address</span>
            )}
            {draft.buyer && isAddress(draft.buyer) && draft.buyer.toLowerCase() === address?.toLowerCase() && (
              <span className={s.error}>Buyer cannot be the same as seller</span>
            )}
          </div>
          <div className={s.fieldGroup}>
            <label className={s.label}>Reviewer's wallet address</label>
            <input
              className={s.input}
              placeholder="0x…"
              value={draft.reviewer}
              onChange={(e) => set('reviewer', e.target.value)}
            />
            <span className={s.hint}>The Reviewer decides disputes. Both parties must agree on them before continuing.</span>
            {draft.reviewer && !isAddress(draft.reviewer) && (
              <span className={s.error}>Not a valid address</span>
            )}
            {draft.reviewer && isAddress(draft.reviewer) && draft.buyer && isAddress(draft.buyer) && draft.reviewer.toLowerCase() === draft.buyer.toLowerCase() && (
              <span className={s.error}>Reviewer cannot be the same as buyer</span>
            )}
          </div>
          <div className={s.fieldGroup}>
            <label className={s.label}>Price</label>
            <div className={s.amountRow}>
              <input
                className={`${s.input} ${s.amountInput}`}
                type="number"
                step="0.01"
                min="0"
                placeholder="5.00"
                value={draft.price}
                onChange={(e) => set('price', e.target.value)}
              />
              <span className={s.unit}>USDC</span>
            </div>
          </div>
          <div className={s.fieldGroup}>
            <label className={s.label}>Your payout address (optional)</label>
            <input
              className={s.input}
              placeholder="Defaults to your connected wallet"
              value={draft.sellerPayout}
              onChange={(e) => set('sellerPayout', e.target.value)}
            />
          </div>
          <div className={s.windowRow}>
            <div className={s.fieldGroup}>
              <label className={s.label}>Fund deadline</label>
              <div className={s.amountRow}>
                <input
                  className={`${s.input} ${s.amountInput}`}
                  type="number"
                  min="1"
                  max="30"
                  value={daysFromSeconds(draft.fundWindow)}
                  onChange={(e) => set('fundWindow', Number(e.target.value) * DAY)}
                />
                <span className={s.unit}>days</span>
              </div>
            </div>
            <div className={s.fieldGroup}>
              <label className={s.label}>Build deadline</label>
              <div className={s.amountRow}>
                <input
                  className={`${s.input} ${s.amountInput}`}
                  type="number"
                  min="1"
                  max="30"
                  value={daysFromSeconds(draft.submitWindow)}
                  onChange={(e) => set('submitWindow', Number(e.target.value) * DAY)}
                />
                <span className={s.unit}>days</span>
              </div>
            </div>
            <div className={s.fieldGroup}>
              <label className={s.label}>Review window</label>
              <div className={s.amountRow}>
                <input
                  className={`${s.input} ${s.amountInput}`}
                  type="number"
                  min="1"
                  max="30"
                  value={daysFromSeconds(draft.reviewWindow)}
                  onChange={(e) => set('reviewWindow', Number(e.target.value) * DAY)}
                />
                <span className={s.unit}>days</span>
              </div>
            </div>
            <div className={s.fieldGroup}>
              <label className={s.label}>Correction window</label>
              <div className={s.amountRow}>
                <input
                  className={`${s.input} ${s.amountInput}`}
                  type="number"
                  min="1"
                  max="30"
                  value={daysFromSeconds(draft.correctionWindow)}
                  onChange={(e) => set('correctionWindow', Number(e.target.value) * DAY)}
                />
                <span className={s.unit}>days</span>
              </div>
            </div>
          </div>
          <div className={s.fieldGroup}>
            <label className={s.label}>Dispute window</label>
            <div className={s.amountRow}>
              <input
                className={`${s.input} ${s.amountInput}`}
                type="number"
                min="1"
                max="30"
                value={daysFromSeconds(draft.disputeWindow)}
                onChange={(e) => set('disputeWindow', Number(e.target.value) * DAY)}
              />
              <span className={s.unit}>days</span>
            </div>
          </div>
        </DeedPanel>
      )}

      {step === 2 && (
        <DeedPanel clause="§ 3" title="Manifest">
          <p style={{ color: 'var(--ink-soft)', fontSize: 'var(--text-sm)' }}>
            The manifest describes what the buyer is purchasing. After the site is connected,
            the app will read the files from the registry and build the manifest automatically.
          </p>
          <p style={{ color: 'var(--ink-soft)', fontSize: 'var(--text-sm)', marginTop: 'var(--space-4)' }}>
            For now, continue to pre-flight. The manifest will be generated from the container's
            files when you submit for review.
          </p>
        </DeedPanel>
      )}

      {step === 3 && (
        <DeedPanel clause="§ 4" title="Pre-flight">
          <div className={s.summary}>
            <div className={s.summaryRow}>
              <span className={s.summaryLabel}>Circuit NFT</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-sm)' }}>
                {draft.nft ? `${draft.nft.slice(0, 10)}…${draft.nft.slice(-6)}` : '—'}
              </span>
            </div>
            <div className={s.summaryRow}>
              <span className={s.summaryLabel}>Token ID</span>
              <span>{draft.tokenId || '—'}</span>
            </div>
            <div className={s.summaryRow}>
              <span className={s.summaryLabel}>Buyer</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-sm)' }}>
                {draft.buyer ? `${draft.buyer.slice(0, 10)}…${draft.buyer.slice(-6)}` : '—'}
              </span>
            </div>
            <div className={s.summaryRow}>
              <span className={s.summaryLabel}>Reviewer</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-sm)' }}>
                {draft.reviewer ? `${draft.reviewer.slice(0, 10)}…${draft.reviewer.slice(-6)}` : '—'}
              </span>
            </div>
            <div className={s.summaryRow}>
              <span className={s.summaryLabel}>Price</span>
              <span>{draft.price ? `${draft.price} USDC` : '—'}</span>
            </div>
            <div className={s.summaryRow}>
              <span className={s.summaryLabel}>Fund deadline</span>
              <span>{daysFromSeconds(draft.fundWindow)} days</span>
            </div>
            <div className={s.summaryRow}>
              <span className={s.summaryLabel}>Build deadline</span>
              <span>{daysFromSeconds(draft.submitWindow)} days</span>
            </div>
            <div className={s.summaryRow}>
              <span className={s.summaryLabel}>Review window</span>
              <span>{daysFromSeconds(draft.reviewWindow)} days</span>
            </div>
          </div>
          <p style={{ marginTop: 'var(--space-4)', fontSize: 'var(--text-sm)', color: 'var(--ink-soft)' }}>
            Confirm the details above. When you open the handover, you will transfer the
            site's NFT into the contract for safekeeping until the deal concludes.
          </p>
        </DeedPanel>
      )}

      {step === 4 && (
        <DeedPanel clause="§ 5" title="Open">
          {tx.phase === 'success' ? (
            <div>
              <p style={{ color: 'var(--verdigris)', fontWeight: 500, marginBottom: 'var(--space-4)' }}>
                Handover opened successfully.
              </p>
              <Button onClick={() => navigate('/mine')}>Go to My handovers</Button>
            </div>
          ) : (
            <div>
              <p style={{ marginBottom: 'var(--space-4)' }}>
                You are about to open this handover on X Layer. This will transfer the
                Circuit NFT into the contract.
              </p>
              {tx.phase === 'error' && tx.error && (
                <TxError error={tx.error} onDismiss={tx.reset} />
              )}
              <Button onClick={handleOpen} disabled={tx.phase === 'pending' || tx.phase === 'confirming'}>
                {tx.phase === 'pending' ? 'Waiting for wallet…' : tx.phase === 'confirming' ? 'Confirming…' : 'Open handover'}
              </Button>
            </div>
          )}
        </DeedPanel>
      )}

      <div className={s.nav}>
        {step > 0 && tx.phase !== 'success' ? (
          <Button variant="secondary" onClick={() => setStep((s) => s - 1)}>Back</Button>
        ) : (
          <span />
        )}
        {step < STEPS.length - 1 && (
          <Button onClick={() => setStep((s) => s + 1)} disabled={!canAdvance(step, draft)}>Continue</Button>
        )}
      </div>
    </div>
  );
}
