import QRCode from 'qrcode';

/** SVG QR code of the phone join address. */
export function qrSvg(url) {
  return QRCode.toString(url, { type: 'svg' });
}
