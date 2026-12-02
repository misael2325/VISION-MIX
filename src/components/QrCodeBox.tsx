import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeBoxProps {
  value: string;
  size?: number;
}

export const QrCodeBox: React.FC<QrCodeBoxProps> = ({ value, size = 136 }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    if (!value) return;
    void QRCode.toDataURL(value, {
      width: size,
      margin: 1,
      color: { dark: '#0B0D12', light: '#FFFFFF' },
    }).then((url) => {
      if (active) setDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="bg-white/10 rounded-xs flex items-center justify-center text-[10px] text-[#9CA3AF]"
      >
        QR...
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt="Código QR de enlace"
      width={size}
      height={size}
      className="rounded-xs bg-white p-1 block shrink-0"
    />
  );
};
