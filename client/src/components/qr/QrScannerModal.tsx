import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, QrCode } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { Button, Modal } from '../ui/Primitives';

export const QrScannerModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onDetected: (sourceCode: string) => void;
}> = ({ open, onClose, onDetected }) => {
  const { t } = useTranslation();
  const [manualCode, setManualCode] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const extractCode = (raw: string): string => {
    const trimmed = raw.trim();
    const match = trimmed.match(/\/source\/([A-Za-z0-9_-]+)/i);
    if (match) return match[1].toUpperCase();
    return trimmed.toUpperCase();
  };

  useEffect(() => {
    if (!open) return;
    setCameraError(null);
    const regionId = 'ww-qr-reader';
    let cancelled = false;

    const timer = setTimeout(async () => {
      if (cancelled) return;
      try {
        const scanner = new Html5Qrcode(regionId);
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            const code = extractCode(decodedText);
            onDetected(code);
            onClose();
          },
          () => {
            // ignore frame scan misses
          }
        );
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? err.message
              : 'Camera unavailable. Enter Source ID below.'
          );
        }
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current?.clear())
          .catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [open, onDetected, onClose]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onDetected(extractCode(manualCode));
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={t('nav.scanQr')} maxWidth="max-w-md">
      <div className="space-y-4">
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-900 min-h-[240px] flex items-center justify-center">
          <div id="ww-qr-reader" className="w-full" />
        </div>

        {cameraError && (
          <div className="flex items-start gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-300">
            <Camera className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{cameraError}</span>
          </div>
        )}

        <form onSubmit={handleManualSubmit} className="space-y-2 border-t border-slate-200 dark:border-neutral-700 pt-4">
          <label className="block text-xs font-semibold text-slate-600 dark:text-neutral-200">
            {t('public.enterSourceCode')}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="WW-00001"
              className="flex-1 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm uppercase"
            />
            <Button type="submit">
              <QrCode className="h-4 w-4" />
              {t('public.findSource')}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
