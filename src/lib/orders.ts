import type { FrameConfiguration, OrderDesign, OrderPhotoSpec, PhotoPreparation, PhotoTransform, Product } from '../types';
import { getProductLayout } from './productDesign';

export interface DesignPhotoInput {
  name: string;
  width: number;
  height: number;
  custom: boolean;
  transform: PhotoTransform;
}

export function getPhotoPreparation(photos: Pick<DesignPhotoInput, 'custom'>[]): PhotoPreparation {
  const uploaded = photos.filter((photo) => photo.custom).length;
  if (uploaded === 0) return 'not-provided';
  return uploaded === photos.length ? 'ready-to-attach' : 'partial';
}

export function createOrderDesign(config: FrameConfiguration, photos: DesignPhotoInput[]): OrderDesign {
  const orderPhotos: OrderPhotoSpec[] = photos.map((photo, index) => ({
    slot: index + 1,
    fileName: photo.custom ? photo.name : `Sample in slot ${index + 1}`,
    originalWidth: photo.width,
    originalHeight: photo.height,
    isSample: !photo.custom,
    transform: { ...photo.transform },
  }));
  return { config: { ...config }, photos: orderPhotos };
}

export function formatMount(product: Product, config: FrameConfiguration) {
  if (config.mat === 'none' || !getProductLayout(product).supportsMount) return 'No mount';
  return `${config.mat[0].toUpperCase()}${config.mat.slice(1)} mount`;
}
