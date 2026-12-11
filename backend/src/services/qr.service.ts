import crypto from 'crypto';
import QRCode from 'qrcode';

export function generateQrToken(): string {
    return crypto.randomBytes(16).toString('hex');
}

export function buildQrDataUrl(token: string): Promise<string> {
    return QRCode.toDataURL(token, {
        errorCorrectionLevel: 'M',
        width: 512,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
    });
}
