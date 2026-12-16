import { memo, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { PreviewPhoto } from '../lib/pdf';
import { getCropMetrics, clampTransform } from '../lib/frameGeometry';
import { getFrameGeometry, getProductLayout } from '../lib/productDesign';
import { isRtlText } from '../lib/text';
import type { FrameConfiguration, PhotoTransform, Product } from '../types';

export { photoCountForProduct } from '../lib/productDesign';

export interface StudioPhoto extends PreviewPhoto {
  id: string;
  name: string;
  custom: boolean;
  width: number;
  height: number;
}

export const DEFAULT_TRANSFORM: PhotoTransform = { zoom: 1, rotation: 0, x: 0, y: 0 };

export function getApertureLabel(photo: StudioPhoto, index: number, total: number) {
  const subject = photo.custom
    ? total > 1 ? `${index + 1} — Photo ${index + 1}: ${photo.name}` : `Photo crop: ${photo.name}`
    : total > 1 ? `Sample ${index + 1} — sample photograph` : 'Sample photograph — photo crop';
  return `${subject}. Drag or use arrow keys to reposition.`;
}

export function createSamplePhoto(index: number): StudioPhoto {
  const family = index % 2 === 1;
  return {
    id: `sample-${index}-${Date.now()}`,
    src: family ? '/images/sample-family.webp' : '/images/sample-couple.webp',
    name: family ? 'Sample family photo' : 'Sample couple photo',
    custom: false,
    width: 600,
    height: 900,
    transform: { ...DEFAULT_TRANSFORM },
  };
}

function useLoadedImage(src: string) {
  const [state, setState] = useState<{ src: string; image: HTMLImageElement | null; failed: boolean }>({ src: '', image: null, failed: false });
  useEffect(() => {
    let active = true;
    const next = new Image();
    next.onload = () => { if (active) setState({ src, image: next, failed: false }); };
    next.onerror = () => { if (active) setState({ src, image: null, failed: true }); };
    next.src = src;
    return () => { active = false; };
  }, [src]);
  return state.src === src ? { image: state.image, failed: state.failed } : { image: null, failed: false };
}

const PhotoCanvas = memo(function PhotoCanvas({ photo, filter }: { photo: StudioPhoto; filter: FrameConfiguration['photoFilter'] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { image, failed } = useLoadedImage(photo.src);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const update = () => {
      const rect = element.getBoundingClientRect();
      setSize((current) => Math.abs(current.width - rect.width) < 0.5 && Math.abs(current.height - rect.height) < 0.5
        ? current
        : { width: rect.width, height: rect.height });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image || !size.width || !size.height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(size.width * ratio);
    const pixelHeight = Math.round(size.height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    ctx.fillStyle = '#e7ded0';
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.filter = filter === 'monochrome' ? 'grayscale(1) contrast(1.06)' : filter === 'warm' ? 'sepia(.24) saturate(.88) contrast(1.02)' : 'none';
    const { scale, offsetX, offsetY, transform } = getCropMetrics(image.naturalWidth, image.naturalHeight, size.width, size.height, photo.transform);
    ctx.translate(size.width / 2 + offsetX, size.height / 2 + offsetY);
    ctx.rotate((transform.rotation * Math.PI) / 180);
    ctx.drawImage(image, (-image.naturalWidth * scale) / 2, (-image.naturalHeight * scale) / 2, image.naturalWidth * scale, image.naturalHeight * scale);
  }, [image, size, photo.transform, filter]);

  return <div className="photo-canvas-wrap" ref={wrapRef}>{failed ? <span className="photo-load-error">Photo unavailable</span> : <canvas ref={canvasRef} aria-hidden="true" />}</div>;
});

interface FramePreviewProps {
  product: Product;
  config: FrameConfiguration;
  photos: StudioPhoto[];
  activeIndex: number;
  onSelectPhoto: (index: number) => void;
  onTransform: (index: number, transform: PhotoTransform) => void;
  background?: 'wall' | 'plain';
  expanded?: boolean;
}

export function FramePreview({ product, config, photos, activeIndex, onSelectPhoto, onTransform, background = 'wall', expanded = false }: FramePreviewProps) {
  const layout = getProductLayout(product);
  const finish = product.finishes.find((item) => item.id === config.finishId) ?? product.finishes[0];
  const drag = useRef<{ index: number; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const matColors = { ivory: '#f2eadc', white: '#fcfbf8', sand: '#dfd1bd', none: '#f2eadc' };
  const geometry = getFrameGeometry(product, config);
  const frameInnerW = geometry.outerW - geometry.border * 2;
  const apertureAreaW = geometry.photoW;
  const apertureAreaH = geometry.photoH;
  const matContentH = geometry.outerH - geometry.border * 2 - geometry.mat * 2 - geometry.archExtra;
  const style = {
    '--frame-color': finish.hex,
    '--mat-color': matColors[config.mat],
    '--frame-border': `${(geometry.border / geometry.outerW) * 100}cqw`,
    '--mat-padding': `${(geometry.mat / frameInnerW) * 100}%`,
    '--mat-padding-top': `${((geometry.mat + geometry.archExtra) / frameInnerW) * 100}%`,
    '--caption-height': geometry.caption ? `${(geometry.caption / matContentH) * 100}%` : '0px',
    '--caption-serif-size': `${(geometry.captionSerifSize / geometry.outerW) * 100}cqw`,
    '--caption-modern-size': `${(geometry.captionModernSize / geometry.outerW) * 100}cqw`,
    '--arch-radius-y': `${((geometry.outerW / 2) / geometry.outerH) * 100}%`,
    '--arch-mat-radius-y': `${((frameInnerW / 2) / (geometry.outerH - geometry.border * 2)) * 100}%`,
    aspectRatio: `${geometry.outerW} / ${geometry.outerH}`,
  } as CSSProperties;
  const gridStyle: CSSProperties = geometry.gap ? {
    columnGap: `${(geometry.gap / apertureAreaW) * 100}%`,
    rowGap: `${(geometry.gap / apertureAreaH) * 100}%`,
  } : {};

  const pointerDown = (event: ReactPointerEvent<HTMLButtonElement>, index: number) => {
    if (event.button !== 0) return;
    onSelectPhoto(index);
    const transform = photos[index].transform;
    drag.current = { index, startX: event.clientX, startY: event.clientY, originX: transform.x, originY: transform.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const pointerMove = (event: ReactPointerEvent<HTMLButtonElement>, index: number) => {
    if (!drag.current || drag.current.index !== index) return;
    const photo = photos[index];
    const rect = event.currentTarget.getBoundingClientRect();
    const next = {
      ...photo.transform,
      x: drag.current.originX + ((event.clientX - drag.current.startX) / rect.width) * 100,
      y: drag.current.originY + ((event.clientY - drag.current.startY) / rect.height) * 100,
    };
    onTransform(index, clampTransform(next, photo.width, photo.height, geometry.width, geometry.height));
  };

  const pointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    drag.current = null;
  };

  const keyboardCrop = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const directions: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    onSelectPhoto(index);
    const photo = photos[index];
    const step = event.shiftKey ? 5 : 1.5;
    onTransform(index, clampTransform({
      ...photo.transform,
      x: photo.transform.x + direction[0] * step,
      y: photo.transform.y + direction[1] * step,
    }, photo.width, photo.height, geometry.width, geometry.height));
  };

  return (
    <div className={`frame-stage frame-stage--${background}${expanded ? ' frame-stage--expanded' : ''}`}>
      <div className="frame-stage__light" aria-hidden="true" />
      <div className={`live-frame live-frame--${product.orientation} live-frame--${layout.profile}${layout.profile === 'glow' ? ' is-glowing' : ''}`} style={style}>
        <div className="live-frame__body">
        <div className={`live-frame__mat${config.caption.trim() ? ' has-caption' : ''}`}>
          <div className={`live-frame__apertures${layout.photoLayout === 'grid-four' ? ' is-grid-four' : layout.photoLayout === 'duo' ? ' is-grid-two' : ''}`} style={gridStyle}>
            {photos.slice(0, layout.count).map((photo, index) => (
              <button
                type="button"
                key={photo.id}
                className={`live-frame__aperture${activeIndex === index ? ' is-active' : ''}`}
                onPointerDown={(event) => pointerDown(event, index)}
                onPointerMove={(event) => pointerMove(event, index)}
                onPointerUp={pointerUp}
                onPointerCancel={pointerUp}
                onClick={() => onSelectPhoto(index)}
                onKeyDown={(event) => keyboardCrop(event, index)}
                aria-pressed={photos.length > 1 ? activeIndex === index : undefined}
                aria-label={getApertureLabel(photo, index, photos.length)}
              >
                <PhotoCanvas photo={photo} filter={config.photoFilter} />
                {!photo.custom && <span className="sample-tag" aria-hidden="true">Sample</span>}{' '}
                {photos.length > 1 && <span className="aperture-number" aria-hidden="true">{index + 1}</span>}
              </button>
            ))}
          </div>
          {config.caption.trim() && <div dir={isRtlText(config.caption) ? 'rtl' : 'ltr'} className={`live-frame__caption live-frame__caption--${config.captionFont}`}><span>{config.caption.trim()}</span></div>}
        </div>
        </div>
      </div>
      <div className="frame-stage__surface" aria-hidden="true" />
      <span className="frame-stage__caption">{product.name} · {finish.name}</span>
    </div>
  );
}

