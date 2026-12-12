import type { CapturedPhoto } from '@/core/types';

export const MAX_UPLOAD_FILE_BYTES = 80 * 1024 * 1024; // 80MB guard (handles 50MP–200MP flagship phone photos safely!)
export const MAX_DECODED_EDGE_PX = 2048; // Protects mobile RAM against 12K decompression bombs while staying crisp 300-DPI

export type SniffedImageFormat =
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'gif'
  | 'avif'
  | 'bmp'
  | 'heic'
  | 'svg'
  | 'unknown';

/**
 * Sniffs true binary file magic bytes — NEVER trusts file extensions or MIME types alone!
 * Explicitly blocks SVG (XSS script injection vector), executables, empty files, and truncated headers.
 */
export function sniffImageMagicBytes(bytes: Uint8Array): SniffedImageFormat {
  if (bytes.length < 12) return 'unknown';

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }

  // JPEG / JFIF / EXIF: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }

  // WebP: RIFF .... WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }

  // GIF: GIF87a or GIF89a
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'gif';
  }

  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'bmp';
  }

  // ISO BMFF box: .... ftyp (AVIF vs HEIC/HEIF)
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);
    if (['avif', 'avis'].includes(brand)) {
      return 'avif';
    }
    if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand)) {
      return 'heic';
    }
  }

  // Detect SVG XML payloads to reject XSS vectors
  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(256, bytes.length)))
    .trimStart()
    .toLowerCase();
  if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
    return 'svg';
  }

  return 'unknown';
}

/**
 * Parses JPEG EXIF Orientation tag (1..8) purely from binary ArrayBuffer.
 * Returns 1 (normal) if absent or non-JPEG.
 */
export function parseJpegExifOrientation(buffer: ArrayBuffer): number {
  const view = new DataView(buffer);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
    return 1;
  }
  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xffe1) {
      // APP1 EXIF segment
      if (offset + 8 > view.byteLength) return 1;
      const exifHeader = view.getUint32(offset + 2, false);
      if (exifHeader !== 0x45786966) return 1; // "Exif"
      const tiffStart = offset + 8;
      if (tiffStart + 8 > view.byteLength) return 1;
      const littleEndian = view.getUint16(tiffStart, false) === 0x4949;
      const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
      const ifdStart = tiffStart + firstIfdOffset;
      if (ifdStart + 2 > view.byteLength) return 1;
      const entries = view.getUint16(ifdStart, littleEndian);
      for (let i = 0; i < entries; i++) {
        const entryOffset = ifdStart + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) break;
        const tag = view.getUint16(entryOffset, littleEndian);
        if (tag === 0x0112) {
          const val = view.getUint16(entryOffset + 8, littleEndian);
          return val >= 1 && val <= 8 ? val : 1;
        }
      }
      return 1;
    } else if ((marker & 0xff00) !== 0xff00) {
      break;
    } else {
      const segLength = view.getUint16(offset, false);
      if (segLength < 2) break;
      offset += segLength;
    }
  }
  return 1;
}

export interface DecodedUploadResult {
  ok: true;
  dataUrl: string;
  width: number;
  height: number;
  format: SniffedImageFormat;
}

export interface DecodedUploadError {
  ok: false;
  code: 'empty' | 'too-large' | 'svg-blocked' | 'heic-unsupported' | 'invalid-format' | 'corrupt';
  messageVi: string;
  messageEn: string;
}

export type SafeDecodeOutcome = DecodedUploadResult | DecodedUploadError;

function mimeForFormat(format: SniffedImageFormat, fallbackType?: string): string {
  switch (format) {
    case 'png':
      return 'image/png';
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'avif':
      return 'image/avif';
    case 'bmp':
      return 'image/bmp';
    case 'heic':
      return 'image/heic';
    default:
      return fallbackType || 'application/octet-stream';
  }
}

/**
 * Safely validates, sniffs magic bytes, streams via createImageBitmap (with HTMLImageElement fallback),
 * downscales cleanly below 2048px (accepting 50MP–200MP flagship phone photos up to 80MB!),
 * and re-encodes into a guaranteed clean, CORS-safe, EXIF-upright dataUrl.
 */
export async function decodeUploadedImageSafe(
  file: File,
  options?: { preserveAlpha?: boolean },
): Promise<SafeDecodeOutcome> {
  if (!file || file.size === 0) {
    return {
      ok: false,
      code: 'empty',
      messageVi: 'Tệp trống (0 byte), không thể tải lên.',
      messageEn: 'Empty file (0 bytes) cannot be imported.',
    };
  }
  if (file.size > MAX_UPLOAD_FILE_BYTES) {
    return {
      ok: false,
      code: 'too-large',
      messageVi: 'Ảnh vượt quá 80MB. Hãy chọn ảnh dung lượng nhỏ hơn để tránh đầy bộ nhớ.',
      messageEn: 'Image exceeds 80MB limit.',
    };
  }

  let headBytes: Uint8Array;
  try {
    // Only slice the first 512 bytes for instant magic-byte sniffing — avoids duplicating huge 40MB buffers in RAM!
    const headBuf = await file.slice(0, 512).arrayBuffer();
    headBytes = new Uint8Array(headBuf);
  } catch {
    return {
      ok: false,
      code: 'corrupt',
      messageVi: 'Không thể đọc tệp ảnh này.',
      messageEn: 'Could not read image file.',
    };
  }

  const format = sniffImageMagicBytes(headBytes);
  if (format === 'svg') {
    return {
      ok: false,
      code: 'svg-blocked',
      messageVi:
        'Chặn tệp SVG vì lý do bảo mật (chống mã độc XSS nhúng trong SVG). Hãy dùng PNG/JPG/WebP/AVIF.',
      messageEn:
        'SVG files are blocked for security (XSS protection). Please use PNG, JPG, WebP, or AVIF.',
    };
  }
  if (format === 'unknown') {
    return {
      ok: false,
      code: 'invalid-format',
      messageVi: 'Tệp không phải ảnh hợp lệ (hỗ trợ JPG, PNG, WebP, AVIF, GIF, BMP).',
      messageEn: 'Unsupported or corrupted file (supports JPG, PNG, WebP, AVIF, GIF, BMP).',
    };
  }

  const properMime = mimeForFormat(format, file.type);
  const typedBlob = file.type === properMime ? file : new Blob([file], { type: properMime });

  // Path 1: Hardware-accelerated createImageBitmap (auto-EXIF orientation + low peak RAM on Android/iOS!)
  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(typedBlob);
      const natW = bitmap.width;
      const natH = bitmap.height;
      if (natW >= 2 && natH >= 2) {
        const scale = Math.min(1, MAX_DECODED_EDGE_PX / Math.max(natW, natH));
        const outW = Math.max(2, Math.round(natW * scale));
        const outH = Math.max(2, Math.round(natH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(bitmap, 0, 0, outW, outH);
          const outMime = options?.preserveAlpha ? 'image/png' : 'image/jpeg';
          const dataUrl = canvas.toDataURL(outMime, 0.93);
          canvas.width = 0;
          canvas.height = 0;
          return { ok: true, dataUrl, width: outW, height: outH, format };
        }
      }
    } catch {
      /* Fall through cleanly to HTMLImageElement decoder below */
    } finally {
      bitmap?.close();
    }
  }

  // Path 2: Standard HTMLImageElement fallback (handles iOS Safari HEIC & older WebViews!)
  const objectUrl = URL.createObjectURL(typedBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });

    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    if (natW < 2 || natH < 2) {
      throw new Error('Zero-sized image');
    }

    const scale = Math.min(1, MAX_DECODED_EDGE_PX / Math.max(natW, natH));
    const outW = Math.max(2, Math.round(natW * scale));
    const outH = Math.max(2, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas2D unavailable');

    ctx.drawImage(img, 0, 0, outW, outH);

    const outMime = options?.preserveAlpha ? 'image/png' : 'image/jpeg';
    const dataUrl = canvas.toDataURL(outMime, 0.93);
    canvas.width = 0;
    canvas.height = 0;

    return { ok: true, dataUrl, width: outW, height: outH, format };
  } catch {
    if (format === 'heic') {
      return {
        ok: false,
        code: 'heic-unsupported',
        messageVi:
          'Trình duyệt Android này chưa đọc trực tiếp file HEIC của iPhone. Hãy chụp lại dạng JPG/PNG hoặc gửi ảnh qua Zalo rồi lưu về máy nhé!',
        messageEn: 'This browser cannot decode HEIC natively. Please convert to JPG/PNG first.',
      };
    }
    return {
      ok: false,
      code: 'corrupt',
      messageVi: 'Ảnh bị lỗi hoặc bị cắt cụt dữ liệu, không thể giải mã.',
      messageEn: 'Image appears corrupted or truncated.',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function decodeUploadedPhotosBatch(
  files: FileList | File[],
  maxCount = 12,
): Promise<{ photos: CapturedPhoto[]; errors: DecodedUploadError[] }> {
  const arr = Array.from(files).slice(0, maxCount);
  const photos: CapturedPhoto[] = [];
  const errors: DecodedUploadError[] = [];

  for (let i = 0; i < arr.length; i++) {
    const outcome = await decodeUploadedImageSafe(arr[i]!);
    if (outcome.ok) {
      photos.push({
        id: `up-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        dataUrl: outcome.dataUrl,
        width: outcome.width,
        height: outcome.height,
        capturedAt: Date.now() + i,
        mirrored: false,
        source: 'upload',
        crop: { offsetX: 0, offsetY: 0, zoom: 1 },
      });
    } else {
      errors.push(outcome);
    }
  }

  return { photos, errors };
}
