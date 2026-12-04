import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Droplets, Printer } from 'lucide-react';
import QRCode from 'qrcode';
import { WaterSource } from '../../types';
import { Button, Modal } from '../ui/Primitives';

export const QrModal: React.FC<{
  source: WaterSource | null;
  onClose: () => void;
}> = ({ source, onClose }) => {
  const { t } = useTranslation();
  const [pngUrl, setPngUrl] = useState<string>('');
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  const publicUrl = source
    ? `${window.location.origin}/source/${source.sourceCode}`
    : '';

  useEffect(() => {
    if (!source) return;
    QRCode.toDataURL(publicUrl, { width: 360, margin: 2 }).then(setPngUrl);
    QRCode.toString(publicUrl, { type: 'svg', margin: 2 }).then(setSvgMarkup);
  }, [source, publicUrl]);

  if (!source) return null;

  const downloadPng = () => {
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `${source.sourceCode}-qr.png`;
    a.click();
  };

  const downloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${source.sourceCode}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printLabel = () => {
    const win = window.open('', '_blank', 'width=540,height=720');
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>WaterWatch QR Label - ${source.sourceCode}</title>
          <style>
            body { font-family: system-ui, sans-serif; display:flex; justify-content:center; padding:24px; }
            .card { border: 3px solid #0d5c75; border-radius: 16px; padding: 24px; width: 380px; text-align:center; }
            .brand { color: #0d5c75; font-size: 20px; font-weight: 800; letter-spacing: 0.5px; }
            .code { display:inline-block; background:#0d5c75; color:#fff; padding:6px 14px; border-radius:999px; font-weight:700; margin:10px 0; font-size:16px; }
            .name { font-size:18px; font-weight:700; margin:6px 0; color:#0f172a; }
            .loc { font-size:13px; color:#475569; margin-bottom:14px; }
            img { width:240px; height:240px; border:1px solid #e2e8f0; border-radius:10px; padding:6px; }
            .inst { margin-top:14px; font-size:13px; line-height:1.5; color:#1e293b; border-top:1px dashed #cbd5e1; padding-top:12px; }
            .url { margin-top:8px; font-size:11px; color:#64748b; word-break:break-all; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="brand">WATERWATCH</div>
            <div class="code">${source.sourceCode}</div>
            <div class="name">${source.name}</div>
            <div class="loc">${source.communityName} • ${source.address}</div>
            <img src="${pngUrl}" alt="${source.sourceCode}" />
            <div class="inst">
              <strong>Scan to report water issues</strong><br/>
              समस्या दर्ज करने के लिए स्कैन करें<br/>
              पाण्याची तक्रार नोंदवण्यासाठी स्कॅन करा
            </div>
            <div class="url">${publicUrl}</div>
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <Modal open={Boolean(source)} onClose={onClose} title={t('sources.qrCode')} maxWidth="max-w-md">
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="w-full rounded-2xl border-2 border-water-700 bg-white p-5 text-slate-900 shadow-sm">
          <div className="flex items-center justify-center gap-2 text-water-700 font-extrabold tracking-wide text-lg">
            <Droplets className="h-5 w-5" />
            <span>WATERWATCH</span>
          </div>
          <div className="mt-2 inline-block rounded-full bg-water-700 px-3.5 py-1 text-sm font-bold text-white">
            {source.sourceCode}
          </div>
          <h4 className="mt-2 text-base font-bold text-slate-900">{source.name}</h4>
          <p className="text-xs text-slate-500">
            {source.communityName} • {source.address}
          </p>
          {pngUrl && (
            <img
              src={pngUrl}
              alt={source.sourceCode}
              className="mx-auto my-3 h-52 w-52 rounded-xl border border-slate-200 p-2"
            />
          )}
          <p className="border-t border-dashed border-slate-200 pt-3 text-xs font-medium text-slate-700 leading-relaxed">
            {t('sources.qrInstructions')}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 break-all">{publicUrl}</p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 w-full">
          <Button variant="outline" size="sm" onClick={downloadPng}>
            <Download className="h-4 w-4" />
            {t('sources.downloadQrPng')}
          </Button>
          <Button variant="outline" size="sm" onClick={downloadSvg}>
            <Download className="h-4 w-4" />
            {t('sources.downloadQrSvg')}
          </Button>
          <Button variant="primary" size="sm" onClick={printLabel}>
            <Printer className="h-4 w-4" />
            {t('sources.printQrLabel')}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
