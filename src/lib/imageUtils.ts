export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB

export const EDITORIAL_PRESETS: { name: string; url: string }[] = [
  { name: 'Mặc định', url: '' },
  {
    name: 'Sương Pine',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#0F2B28'/><stop offset='.55' stop-color='#14423C'/><stop offset='1' stop-color='#0C1717'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/><path d='M0 440 Q240 360 480 430 T800 400 V600 H0 Z' fill='#1B574F' opacity='.35'/><path d='M0 500 Q300 440 580 505 T800 480 V600 H0 Z' fill='#0A1E1C' opacity='.5'/></svg>`
    )}`,
  },
  {
    name: 'Gốm Terracotta',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#3B211A'/><stop offset='.55' stop-color='#693326'/><stop offset='1' stop-color='#231410'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/><circle cx='650' cy='120' r='220' fill='#D96B43' opacity='.18'/><circle cx='140' cy='500' r='260' fill='#9E472A' opacity='.22'/></svg>`
    )}`,
  },
  {
    name: 'Đá phiến',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#1B2028'/><stop offset='.6' stop-color='#2A313D'/><stop offset='1' stop-color='#12161C'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/><line x1='0' y1='140' x2='800' y2='90' stroke='#ffffff' stroke-opacity='.06' stroke-width='2'/><line x1='0' y1='320' x2='800' y2='270' stroke='#ffffff' stroke-opacity='.05' stroke-width='2'/><line x1='0' y1='490' x2='800' y2='440' stroke='#ffffff' stroke-opacity='.04' stroke-width='2'/></svg>`
    )}`,
  },
  {
    name: 'Nắng Vàng',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#4A3516'/><stop offset='.55' stop-color='#8B6220'/><stop offset='1' stop-color='#2E210F'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/><circle cx='660' cy='110' r='200' fill='#F2C14E' opacity='.22'/><path d='M0 460 Q280 390 540 450 T800 420 V600 H0 Z' fill='#3B2A10' opacity='.45'/></svg>`
    )}`,
  },
  {
    name: 'Đêm Indigo',
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#151A36'/><stop offset='.55' stop-color='#2B366B'/><stop offset='1' stop-color='#0E1124'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/><circle cx='180' cy='130' r='180' fill='#6366F1' opacity='.18'/><circle cx='640' cy='460' r='240' fill='#38BDF8' opacity='.12'/></svg>`
    )}`,
  },
];

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Chỉ hỗ trợ ảnh định dạng JPG, PNG, WebP hoặc GIF.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Ảnh quá lớn (tối đa 8 MB). Hãy chọn ảnh nhẹ hơn.';
  }
  return null;
}

export function compressImageToDataUrl(
  file: File,
  maxWidth = 1080,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function verifyImageUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(false), 6000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    img.src = url;
  });
}
