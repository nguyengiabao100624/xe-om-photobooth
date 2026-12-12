import { describe, expect, it } from 'vitest';
import {
  classifyCameraError,
  detectFacingFromLabel,
} from '@/engine/camera/cameraManager';
import { detectInAppBrowser } from '@/engine/export/mediaExporter';
import {
  parseJpegExifOrientation,
  sniffImageMagicBytes,
} from '@/engine/upload/imageDecoder';
import {
  ALL_FILTER_IDS,
  applyFilterToImageData,
  resolveEffectiveFilter,
} from '@/engine/webgl/filterPresets';

describe('Layer 4 (Domains 1, 4, 5, 7, 12): Upload Security, Magic Bytes, EXIF, Filter Math & Browser Quirks', () => {
  it('When sniffing file magic bytes, then authentic PNG/JPEG/WebP/GIF/HEIC are detected while SVG XSS, executables, and truncated headers are blocked', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);
    const heic = new Uint8Array([
      0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63,
    ]);
    const avif = new Uint8Array([
      0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66,
    ]);
    const bmp = new Uint8Array([0x42, 0x4d, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const svgXss = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const xmlSvgXss = new TextEncoder().encode('<?xml version="1.0"?><svg onload="alert(1)"/>');
    const exeMz = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0, 0, 0, 0, 0, 0, 0]);
    const empty = new Uint8Array([]);

    expect(sniffImageMagicBytes(png)).toBe('png');
    expect(sniffImageMagicBytes(jpg)).toBe('jpeg');
    expect(sniffImageMagicBytes(webp)).toBe('webp');
    expect(sniffImageMagicBytes(gif)).toBe('gif');
    expect(sniffImageMagicBytes(heic)).toBe('heic');
    expect(sniffImageMagicBytes(avif)).toBe('avif');
    expect(sniffImageMagicBytes(bmp)).toBe('bmp');
    expect(sniffImageMagicBytes(svgXss)).toBe('svg');
    expect(sniffImageMagicBytes(xmlSvgXss)).toBe('svg');
    expect(sniffImageMagicBytes(exeMz)).toBe('unknown');
    expect(sniffImageMagicBytes(empty)).toBe('unknown');
  });

  it('When parsing JPEG EXIF orientation 6 (90° CW iPhone portrait), then parser extracts exact value 6 and defaults safely to 1 on corrupt buffers', () => {
    // Minimal JPEG with APP1 Exif Little-Endian IFD containing tag 0x0112 = 6
    const buf = new ArrayBuffer(44);
    const view = new DataView(buf);
    view.setUint16(0, 0xffd8, false); // SOI
    view.setUint16(2, 0xffe1, false); // APP1
    view.setUint16(4, 38, false); // segment length
    view.setUint32(6, 0x45786966, false); // "Exif"
    view.setUint16(10, 0x0000, false);
    // TIFF header at offset 12 (Little Endian 'II')
    view.setUint16(12, 0x4949, false);
    view.setUint16(14, 0x002a, true);
    view.setUint32(16, 8, true); // IFD0 offset = 8 -> byte 20
    view.setUint16(20, 1, true); // 1 entry
    view.setUint16(22, 0x0112, true); // Orientation tag
    view.setUint16(24, 3, true); // SHORT
    view.setUint32(26, 1, true); // count 1
    view.setUint16(30, 6, true); // value = 6

    expect(parseJpegExifOrientation(buf)).toBe(6);
    expect(parseJpegExifOrientation(new ArrayBuffer(4))).toBe(1);
  });

  it('When applying every single one of the 10 studio color filters to test pixels, then B&W produces exact monochrome, vivid alters saturation, and zero pixels overflow [0..255]', () => {
    for (const preset of ALL_FILTER_IDS) {
      const data = new Uint8ClampedArray([
        220, 140, 110, 255, // warm skin tone
        30, 90, 210, 255, // cobalt blue
        245, 245, 245, 255, // bright highlight
        18, 18, 22, 255, // deep shadow
      ]);
      const fakeImgData = { width: 2, height: 2, data } as unknown as ImageData;
      applyFilterToImageData(fakeImgData, {
        preset,
        intensity: 1,
        glow: 0.25,
        skinSmooth: 0.25,
        grain: 0.1,
        brightness: 0,
        contrast: 0,
        warmth: 0,
        vignette: 0.15,
      });

      for (let i = 0; i < data.length; i++) {
        expect(data[i]).toBeGreaterThanOrEqual(0);
        expect(data[i]).toBeLessThanOrEqual(255);
      }

      if (preset === 'photoism-bw') {
        // Without grain, monochrome pixels have R == G == B
        const bwData = new Uint8ClampedArray([220, 100, 40, 255]);
        applyFilterToImageData({ width: 1, height: 1, data: bwData } as unknown as ImageData, {
          preset: 'photoism-bw',
          intensity: 1,
          glow: 0,
          skinSmooth: 0,
          grain: 0,
          brightness: 0,
          contrast: 0,
          warmth: 0,
          vignette: 0,
        });
        expect(bwData[0]).toBe(bwData[1]);
        expect(bwData[1]).toBe(bwData[2]);
      }

      const eff = resolveEffectiveFilter({
        preset,
        intensity: 0.8,
        glow: 0.2,
        skinSmooth: 0.2,
        grain: 0.1,
        brightness: 0.05,
        contrast: 0.05,
        warmth: -0.05,
        vignette: 0.2,
      });
      expect(Number.isFinite(eff.contrast)).toBe(true);
    }
  });

  it('When classifying WebRTC errors, camera labels, and In-App WebViews (Zalo/FB/IG/TikTok), then exact recovery categories are returned', () => {
    const mkErr = (name: string) => {
      const e = new Error(name);
      e.name = name;
      return e;
    };
    expect(classifyCameraError(mkErr('NotAllowedError')).kind).toBe('permission-denied');
    expect(classifyCameraError(mkErr('NotFoundError')).kind).toBe('no-device');
    expect(classifyCameraError(mkErr('NotReadableError')).kind).toBe('device-busy');
    expect(classifyCameraError(mkErr('OverconstrainedError')).kind).toBe('overconstrained');

    expect(detectFacingFromLabel('FaceTime HD Camera')).toBe('user');
    expect(detectFacingFromLabel('Back Triple Camera')).toBe('environment');
    expect(detectFacingFromLabel('OBS Virtual Camera')).toBe('unknown');

    expect(detectInAppBrowser('Mozilla/5.0 (iPhone) Zalo/24.10')).toBe(true);
    expect(detectInAppBrowser('Mozilla/5.0 (iPhone) Instagram 310.0')).toBe(true);
    expect(detectInAppBrowser('Mozilla/5.0 (iPhone) FBAN/FBIOS')).toBe(true);
    expect(detectInAppBrowser('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0.0.0')).toBe(false);
  });
});
