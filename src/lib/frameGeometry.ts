import type { MountStyle, PhotoTransform, Product } from '../types';
import { getFrameGeometry, parsePhysicalSize } from './productDesign';

export { parsePhysicalSize } from './productDesign';

export const MIN_PHOTO_ZOOM = 1;
export const MAX_PHOTO_ZOOM = 2.5;

export function normaliseRotation(rotation: number) {
  if (!Number.isFinite(rotation)) return 0;
  return ((Math.round(rotation / 90) * 90) % 360 + 360) % 360;
}

export function clampTransform(
  transform: PhotoTransform,
  imageWidth: number,
  imageHeight: number,
  cellWidth: number,
  cellHeight: number,
): PhotoTransform {
  const safeImageWidth = Math.max(1, imageWidth);
  const safeImageHeight = Math.max(1, imageHeight);
  const safeCellWidth = Math.max(1, cellWidth);
  const safeCellHeight = Math.max(1, cellHeight);
  const zoom = Math.min(MAX_PHOTO_ZOOM, Math.max(MIN_PHOTO_ZOOM, Number.isFinite(transform.zoom) ? transform.zoom : 1));
  const rotation = normaliseRotation(transform.rotation);
  const rotated = rotation % 180 === 90;
  const effectiveWidth = rotated ? safeImageHeight : safeImageWidth;
  const effectiveHeight = rotated ? safeImageWidth : safeImageHeight;
  const scale = Math.max(safeCellWidth / effectiveWidth, safeCellHeight / effectiveHeight) * zoom;
  const renderedWidth = effectiveWidth * scale;
  const renderedHeight = effectiveHeight * scale;
  const maxX = Math.max(0, ((renderedWidth - safeCellWidth) / 2) / safeCellWidth * 100);
  const maxY = Math.max(0, ((renderedHeight - safeCellHeight) / 2) / safeCellHeight * 100);
  const x = Number.isFinite(transform.x) ? transform.x : 0;
  const y = Number.isFinite(transform.y) ? transform.y : 0;

  return {
    zoom,
    rotation,
    x: Math.min(maxX, Math.max(-maxX, x)),
    y: Math.min(maxY, Math.max(-maxY, y)),
  };
}

export function getCropMetrics(
  imageWidth: number,
  imageHeight: number,
  cellWidth: number,
  cellHeight: number,
  transform: PhotoTransform,
) {
  const clamped = clampTransform(transform, imageWidth, imageHeight, cellWidth, cellHeight);
  const rotated = clamped.rotation % 180 === 90;
  const effectiveWidth = rotated ? imageHeight : imageWidth;
  const effectiveHeight = rotated ? imageWidth : imageHeight;
  const scale = Math.max(cellWidth / effectiveWidth, cellHeight / effectiveHeight) * clamped.zoom;
  return {
    transform: clamped,
    scale,
    offsetX: (clamped.x / 100) * cellWidth,
    offsetY: (clamped.y / 100) * cellHeight,
  };
}

export function getPhysicalAperture(product: Product, dimensions: string, mat: MountStyle, hasCaption: boolean) {
  if (!parsePhysicalSize(dimensions, product.orientation)) return null;
  const geometry = getFrameGeometry(product, { sizeId: '', mat, caption: hasCaption ? 'caption' : '' }, dimensions);
  if (geometry.physicalWidth < 0.5 || geometry.physicalHeight < 0.5) return null;
  return { width: geometry.physicalWidth, height: geometry.physicalHeight };
}

export function calculatePrintDpi(
  product: Product,
  dimensions: string,
  mat: MountStyle,
  hasCaption: boolean,
  imageWidth: number,
  imageHeight: number,
  transform: PhotoTransform,
) {
  const aperture = getPhysicalAperture(product, dimensions, mat, hasCaption);
  if (!aperture || imageWidth <= 0 || imageHeight <= 0) return null;
  const rotation = normaliseRotation(transform.rotation);
  const zoom = Math.max(MIN_PHOTO_ZOOM, Math.min(MAX_PHOTO_ZOOM, transform.zoom));
  const effectiveWidth = rotation % 180 === 90 ? imageHeight : imageWidth;
  const effectiveHeight = rotation % 180 === 90 ? imageWidth : imageHeight;
  return Math.min(effectiveWidth / (aperture.width * zoom), effectiveHeight / (aperture.height * zoom));
}
