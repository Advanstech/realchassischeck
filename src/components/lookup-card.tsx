'use client';

import { useMutation } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Car,
  FileText,
  Info,
  LockKeyhole,
  Search,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { createLookup, friendlyError, type PreviewPayload } from '@/lib/api';
import { vinCardScrollDelta } from '@/lib/scroll-focus';
import {
  caretFromRawPosition,
  formatVinDisplay,
  formatVinInput,
  normaliseVin,
  validateVin,
} from '@/lib/vin';

interface LookupCardProps {
  readonly variant?: 'default' | 'immersive';
  readonly navigateOnSuccess?: boolean;
  readonly onLookupStart?: () => void;
  readonly onLookupSuccess?: (preview: PreviewPayload) => void;
  readonly onLookupError?: () => void;
}

export function LookupCard({
  variant = 'default',
  navigateOnSuccess = true,
  onLookupStart,
  onLookupSuccess,
  onLookupError,
}: LookupCardProps = {}) {
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCaret = useRef<number | null>(null);
  const [vin, setVin] = useState('');
  const [localError, setLocalError] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const lookup = useMutation({
    mutationFn: (identifier: string) => createLookup({ identifier, shippingFrom: 'not_sure' }),
    onMutate: () => onLookupStart?.(),
    onSuccess: (preview) => {
      onLookupSuccess?.(preview);
      if (navigateOnSuccess) router.push(`/preview/${preview.publicId}`);
    },
    onError: () => onLookupError?.(),
  });
  const displayVin = formatVinDisplay(vin);

  useEffect(() => {
    const input = inputRef.current;
    const card = cardRef.current;
    if (!input || !card) return;
    let frame = 0;
    let timer: number | undefined;
    let settleTimer: number | undefined;

    const align = () => {
      if (document.activeElement !== input) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect();
        const visualViewport = window.visualViewport;
        const visualTop = visualViewport?.offsetTop ?? 0;
        const visualHeight = visualViewport?.height ?? window.innerHeight;
        const headerBottom =
          document.querySelector<HTMLElement>('.site-header')?.getBoundingClientRect().bottom ??
          visualTop;
        const headerOverlap = Math.max(
          0,
          Math.min(headerBottom, visualTop + visualHeight) - visualTop,
        );
        const delta = vinCardScrollDelta(
          { top: rect.top, bottom: rect.bottom, height: rect.height },
          { top: visualTop + headerOverlap, height: visualHeight - headerOverlap },
          window.innerWidth < 640 ? 12 : 24,
        );
        if (Math.abs(delta) < 1) return;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollBy({ top: delta, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    };

    const schedule = (delay = 120) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(align, delay);
    };
    const trigger = () => {
      schedule(100);
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(align, 520);
    };
    const onViewportChange = () => schedule(140);
    const cancel = () => {
      window.clearTimeout(timer);
      window.clearTimeout(settleTimer);
      cancelAnimationFrame(frame);
    };

    input.addEventListener('focus', trigger);
    input.addEventListener('pointerdown', trigger);
    input.addEventListener('blur', cancel);
    window.addEventListener('resize', onViewportChange);
    window.visualViewport?.addEventListener('resize', onViewportChange);

    return () => {
      cancel();
      input.removeEventListener('focus', trigger);
      input.removeEventListener('pointerdown', trigger);
      input.removeEventListener('blur', cancel);
      window.removeEventListener('resize', onViewportChange);
      window.visualViewport?.removeEventListener('resize', onViewportChange);
    };
  }, []);

  useLayoutEffect(() => {
    const rawCaret = pendingCaret.current;
    if (rawCaret === null) return;
    pendingCaret.current = null;
    const input = inputRef.current;
    if (!input) return;
    const caret = caretFromRawPosition(rawCaret, displayVin);
    input.setSelectionRange(caret, caret);
  }, [displayVin]);

  function commitVin(nextValue: string, rawCaret: number) {
    const next = formatVinInput(nextValue);
    const caret = Math.max(0, Math.min(rawCaret, next.length));
    setLocalError('');
    lookup.reset();

    if (next === vin) {
      const input = inputRef.current;
      if (input) {
        const formatted = formatVinDisplay(next);
        input.value = formatted;
        const position = caretFromRawPosition(caret, formatted);
        input.setSelectionRange(position, position);
      }
      return;
    }

    pendingCaret.current = caret;
    setVin(next);
  }

  function handleVinChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const selection = input.selectionStart ?? input.value.length;
    const rawCaret = formatVinInput(input.value.slice(0, selection)).length;
    commitVin(input.value, rawCaret);
  }

  function handleVinKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (
      (event.key !== 'Backspace' && event.key !== 'Delete') ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    ) {
      return;
    }
    const input = event.currentTarget;
    if (input.selectionStart === null || input.selectionStart !== input.selectionEnd) return;
    const caret = input.selectionStart;
    const isBackspace = event.key === 'Backspace';
    const neighbour = isBackspace ? input.value[caret - 1] : input.value[caret];
    if (neighbour !== '-') return;

    event.preventDefault();
    const rawBefore = formatVinInput(
      input.value.slice(0, isBackspace ? caret - 1 : caret),
    ).length;
    const nextRaw = isBackspace
      ? vin.slice(0, rawBefore - 1) + vin.slice(rawBefore)
      : vin.slice(0, rawBefore) + vin.slice(rawBefore + 1);
    commitVin(nextRaw, isBackspace ? Math.max(0, rawBefore - 1) : rawBefore);
  }

  function checkVin(event: FormEvent) {
    event.preventDefault();
    const problem = validateVin(vin);
    if (problem) {
      setLocalError(problem);
      return;
    }
    setLocalError('');
    lookup.mutate(normaliseVin(vin));
  }

  const error =
    localError ||
    (lookup.error
      ? friendlyError(
          lookup.error,
          'We could not reach the check service. Check your connection and try again.',
        )
      : '');

  return (
    <div
      className={`vin-card${variant === 'immersive' ? ' vin-card-immersive' : ''}`}
      ref={cardRef}
    >
      <div className="vin-card-heading">
        <ShieldCheck size={20} aria-hidden="true" />
        <strong>Start with a free VIN check</strong>
        <span>No account needed</span>
      </div>
      <form onSubmit={checkVin} noValidate>
        <label className="sr-only" htmlFor="vin">
          Vehicle identification number
        </label>
        <div className="vin-form">
          <div className="vin-input">
            <Search size={19} aria-hidden="true" />
            <input
              id="vin"
              name="vin"
              ref={inputRef}
              value={displayVin}
              onChange={handleVinChange}
              onKeyDown={handleVinKeyDown}
              placeholder="Enter your 17-character VIN"
              aria-describedby={`vin-counter${error ? ' vin-error' : ''}`}
              aria-invalid={Boolean(error)}
              disabled={lookup.isPending}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
            />
            <span
              className="vin-counter"
              id="vin-counter"
              data-complete={vin.length === 17 || undefined}
              aria-label={`${vin.length} of 17 VIN characters entered`}
            >
              {vin.length}/17
            </span>
          </div>
          <button className="button red" type="submit" disabled={lookup.isPending}>
            {lookup.isPending ? 'Checking…' : 'Check VIN'} <ArrowRight size={17} />
          </button>
        </div>
        {error ? (
          <p className="form-error" id="vin-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
      <div className="vin-help">
        <button type="button" onClick={() => setHelpOpen(true)}>
          <Info size={13} /> Where can I find my VIN?
        </button>
        <Link href="/sample-report">
          View a sample <ArrowUpRight size={13} />
        </Link>
      </div>
      <div className="vin-foot">
        <LockKeyhole size={12} /> Free vehicle details. Pay only for the full story.
      </div>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="report-dialog">
          <div className="dialog-eyebrow">
            <Search size={20} /> FIND YOUR VIN
          </div>
          <DialogTitle className="dialog-title">17 characters. One unique story.</DialogTitle>
          <DialogDescription>
            Your VIN identifies the vehicle. Look for it in these places:
          </DialogDescription>
          <ul className="dialog-list">
            <li>
              <Car size={20} />
              Dashboard, near the bottom of the windscreen
            </li>
            <li>
              <ShieldCheck size={20} />
              Inside the driver’s door frame
            </li>
            <li>
              <FileText size={20} />
              Vehicle registration or insurance documents
            </li>
          </ul>
          <div className="preview-message">
            VINs contain 17 letters and numbers, but never the letters I, O or Q.
          </div>
          <button type="button" className="button navy" onClick={() => setHelpOpen(false)}>
            I’m ready to check <ArrowRight size={16} />
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
