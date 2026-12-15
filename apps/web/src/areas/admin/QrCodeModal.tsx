import { useRef, useState } from 'react';
import type { AdminTableDto } from '@cafe/contracts';
import { QRCodeCanvas } from 'qrcode.react';

export interface QrCodeModalProps {
  table: AdminTableDto;
  onClose: () => void;
}

export function QrCodeModal({ table, onClose }: QrCodeModalProps) {
  const qrContainerRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);

  const qrUrl = `${window.location.origin}/menu?qr=${encodeURIComponent(table.qrCode)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadPng = () => {
    const sourceCanvas = qrContainerRef.current?.querySelector('canvas');
    if (!sourceCanvas) return;

    // Render a printable card with table title & QR code caption
    const padding = 28;
    const footerHeight = 64;
    const out = document.createElement('canvas');
    out.width = sourceCanvas.width + padding * 2;
    out.height = sourceCanvas.height + padding * 2 + footerHeight;

    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(sourceCanvas, padding, padding);

    ctx.fillStyle = '#16241f';
    ctx.font = 'bold 20px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`G18 COFFEE · ${table.name}`, out.width / 2, sourceCanvas.height + padding + 28);

    ctx.fillStyle = '#52655c';
    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.fillText(`${table.area} · ${table.qrCode}`, out.width / 2, sourceCanvas.height + padding + 50);

    const link = document.createElement('a');
    link.download = `${table.qrCode}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="tv3-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="tv3-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tv3-modal-header">
          <h3 id="qr-modal-title">Mã QR — {table.name}</h3>
          <button type="button" className="tv3-modal-close" aria-label="Đóng" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="qr-preview-box" ref={qrContainerRef}>
          <QRCodeCanvas
            value={qrUrl}
            size={220}
            level="M"
            marginSize={3}
            bgColor="#ffffff"
            fgColor="#16241f"
          />
          <div>
            <strong>{table.name}</strong> · <span className="muted-inline">{table.area}</span> ·{' '}
            <code>{table.qrCode}</code>
          </div>
          <div className="qr-url-box">{qrUrl}</div>
        </div>

        <div className="tv3-modal-actions">
          <button type="button" className="btn" onClick={() => void handleCopy()}>
            {copied ? 'Đã sao chép liên kết' : 'Sao chép liên kết'}
          </button>
          <button type="button" className="btn primary" onClick={handleDownloadPng}>
            Tải ảnh QR (PNG)
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
