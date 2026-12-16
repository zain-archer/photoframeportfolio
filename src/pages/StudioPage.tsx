import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, BadgeCheck, Check, ChevronRight, Download, Expand, Gift, ImagePlus, Info, LoaderCircle, MessageCircle, Minus, Move, Plus, RefreshCw, RotateCw, ShieldCheck, Sparkles, Sun, Trash2, UploadCloud, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { FramePreview, createSamplePhoto, DEFAULT_TRANSFORM, type StudioPhoto } from '../components/FramePreview';
import { OrderReviewModal } from '../components/OrderReviewModal';
import { useStudio } from '../context/StudioContext';
import { useStudioUIActions } from '../context/StudioUIContext';
import { DEFAULT_PRODUCTS, formatPrice } from '../data/products';
import { useOverlay } from '../hooks';
import { clampTransform, calculatePrintDpi } from '../lib/frameGeometry';
import { createOrderDesign, formatMount, getPhotoPreparation } from '../lib/orders';
import { downloadDesignSummary } from '../lib/pdf';
import { calculateFramePrice, getStartingPrice, getStartingSize, GIFT_WRAP_PRICE } from '../lib/pricing';
import { getCanonicalCellSize, getProductLayout, photoCountForProduct } from '../lib/productDesign';
import type { FrameConfiguration, Order, PhotoTransform, Product } from '../types';

const MAT_OPTIONS = [
  { id: 'ivory', label: 'Warm ivory', hex: '#f2eadc' },
  { id: 'white', label: 'Soft white', hex: '#fcfbf8' },
  { id: 'sand', label: 'Natural sand', hex: '#dfd1bd' },
  { id: 'none', label: 'No mount', hex: 'transparent' },
] as const;

interface StudioDraft {
  config: FrameConfiguration;
  photos: StudioPhoto[];
}

// In-memory only: designs survive product/page switches in this tab, never a refresh or shared device restart.
const DRAFT_CACHE = new Map<string, StudioDraft>();
const PHOTO_LIBRARY: (StudioPhoto | undefined)[] = [];

function initialConfig(product: Product, sizeId?: string | null): FrameConfiguration {
  const layout = getProductLayout(product);
  const size = product.sizes.find((item) => item.id === sizeId) ?? getStartingSize(product);
  return {
    productId: product.id,
    sizeId: size.id,
    finishId: product.finishes[0].id,
    mat: layout.supportsMount ? layout.defaultMat : 'none',
    caption: '',
    captionFont: 'serif',
    photoFilter: 'original',
    giftWrap: false,
    giftNote: '',
    quantity: 1,
  };
}

function validDraftConfig(product: Product, draft: FrameConfiguration | undefined, requestedSize?: string | null) {
  const fallback = initialConfig(product, requestedSize);
  if (!draft) return fallback;
  const layout = getProductLayout(product);
  return {
    ...draft,
    productId: product.id,
    sizeId: product.sizes.some((size) => size.id === requestedSize)
      ? requestedSize!
      : product.sizes.some((size) => size.id === draft.sizeId) ? draft.sizeId : fallback.sizeId,
    finishId: product.finishes.some((finish) => finish.id === draft.finishId) ? draft.finishId : fallback.finishId,
    mat: layout.supportsMount ? draft.mat : 'none',
  };
}

function photosForProduct(product: Product) {
  return Array.from({ length: photoCountForProduct(product) }, (_, index) => {
    const original = PHOTO_LIBRARY[index];
    return original
      ? { ...original, transform: { ...DEFAULT_TRANSFORM } }
      : createSamplePhoto(index);
  });
}

function readPhotoFile(file: File, index: number): Promise<StudioPhoto> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0) {
      reject(new Error(`${file.name || 'This file'}: please choose a non-empty JPG, PNG or WEBP image.`));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error(`${file.name}: please choose an image under 10 MB.`));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`We couldn’t read ${file.name}.`));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error(`${file.name} doesn’t appear to be a supported photo.`));
      image.onload = () => {
        try {
          if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 40_000_000) {
            reject(new Error(`${file.name}: please use an image under 40 megapixels.`));
            return;
          }
          const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Canvas is unavailable');
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve({
            id: `photo-${window.crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}-${index}`,
            src: canvas.toDataURL('image/jpeg', 0.91),
            name: file.name.slice(0, 180),
            custom: true,
            width: image.naturalWidth,
            height: image.naturalHeight,
            transform: { ...DEFAULT_TRANSFORM },
          });
        } catch {
          reject(new Error(`${file.name} could not be prepared. Try exporting it as a standard JPG.`));
        }
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function StudioPage() {
  const { products, activeProducts, settings, notify, toggleShortlist, shortlist, isDemoMode } = useStudio();
  const { startWhatsApp } = useStudioUIActions();
  const [searchParams, setSearchParams] = useSearchParams();
  const productParam = searchParams.get('product');
  const hiddenPreview = isDemoMode && searchParams.get('preview') === '1'
    ? products.find((item) => item.id === productParam && !item.active)
    : undefined;
  const hasProducts = activeProducts.length > 0 || Boolean(hiddenPreview);
  const product = hiddenPreview ?? activeProducts.find((item) => item.id === productParam) ?? activeProducts[0] ?? DEFAULT_PRODUCTS[0];
  const requestedSize = searchParams.get('size');
  const [config, setConfig] = useState<FrameConfiguration>(() => validDraftConfig(product, DRAFT_CACHE.get(product.id)?.config, requestedSize));
  const [photos, setPhotos] = useState<StudioPhoto[]>(() => DRAFT_CACHE.get(product.id)?.photos ?? photosForProduct(product));
  const [activePhoto, setActivePhoto] = useState(0);
  const [uploadTarget, setUploadTarget] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [background, setBackground] = useState<'wall' | 'plain'>('wall');
  const [expanded, setExpanded] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadTargetRef = useRef<number | null>(null);
  const productList = useRef<HTMLDivElement>(null);
  const expandedDialogRef = useRef<HTMLDivElement>(null);
  const latestDraft = useRef<StudioDraft>({ config, photos });
  const activeProductId = useRef(product.id);
  const uploadGeneration = useRef(0);
  useOverlay(expanded, () => setExpanded(false), expandedDialogRef);

  const requiredPhotos = photoCountForProduct(product);
  const requiredPhotoCount = useRef(requiredPhotos);
  requiredPhotoCount.current = requiredPhotos;
  const layout = getProductLayout(product);
  const canonicalCell = getCanonicalCellSize(product, config);
  const canonicalCellWidth = canonicalCell.width;
  const canonicalCellHeight = canonicalCell.height;
  const pricing = calculateFramePrice(product, config);
  const { size, finish, total } = pricing;
  const active = photos[activePhoto] ?? photos[0];
  const saved = shortlist.includes(product.id);

  useEffect(() => {
    latestDraft.current = { config, photos };
    photos.forEach((photo, index) => { PHOTO_LIBRARY[index] = photo.custom ? photo : undefined; });
  }, [config, photos]);

  useEffect(() => () => {
    DRAFT_CACHE.set(activeProductId.current, latestDraft.current);
    uploadGeneration.current += 1;
  }, []);

  useEffect(() => {
    if (!hasProducts) return;
    if (activeProductId.current !== product.id) {
      DRAFT_CACHE.set(activeProductId.current, latestDraft.current);
      uploadGeneration.current += 1;
      setUploading(false);
      const savedDraft = DRAFT_CACHE.get(product.id);
      setConfig(validDraftConfig(product, savedDraft?.config, requestedSize));
      setPhotos(savedDraft?.photos.length === requiredPhotos ? savedDraft.photos : photosForProduct(product));
      setActivePhoto(0);
      setReviewOpen(false);
      activeProductId.current = product.id;
    }
    const list = productList.current;
    const selected = list?.querySelector<HTMLElement>('button.active');
    if (list && selected) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      list.scrollTo({ left: Math.max(0, selected.offsetLeft - list.clientWidth / 2 + selected.clientWidth / 2), behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }, [hasProducts, product, requestedSize, requiredPhotos]);

  useEffect(() => {
    if (!hasProducts) return;
    if (requestedSize && product.sizes.some((item) => item.id === requestedSize)) {
      setConfig((current) => current.sizeId === requestedSize ? current : { ...current, sizeId: requestedSize });
    }
  }, [hasProducts, product, requestedSize]);

  // Reconcile an open draft if an admin edit changes this product in another tab.
  useEffect(() => {
    setConfig((current) => {
      const next = validDraftConfig(product, current);
      return JSON.stringify(next) === JSON.stringify(current) ? current : next;
    });
  }, [product]);

  useEffect(() => {
    setPhotos((current) => {
      if (current.length === requiredPhotos) return current;
      if (current.length > requiredPhotos) return current.slice(0, requiredPhotos);
      return [...current, ...Array.from({ length: requiredPhotos - current.length }, (_, offset) => {
        const index = current.length + offset;
        const original = PHOTO_LIBRARY[index];
        return original ? { ...original, transform: { ...DEFAULT_TRANSFORM } } : createSamplePhoto(index);
      })];
    });
    setActivePhoto((current) => Math.min(current, requiredPhotos - 1));
  }, [requiredPhotos]);

  useEffect(() => {
    setPhotos((current) => {
      let changed = false;
      const next = current.map((photo) => {
        const transform = clampTransform(photo.transform, photo.width, photo.height, canonicalCellWidth, canonicalCellHeight);
        const same = transform.x === photo.transform.x && transform.y === photo.transform.y
          && transform.zoom === photo.transform.zoom && transform.rotation === photo.transform.rotation;
        if (!same) changed = true;
        return same ? photo : { ...photo, transform };
      });
      return changed ? next : current;
    });
  }, [canonicalCellWidth, canonicalCellHeight]);

  useEffect(() => {
    if (!hasProducts) return;
    const invalidSize = Boolean(requestedSize && !product.sizes.some((item) => item.id === requestedSize));
    if (productParam !== product.id || invalidSize) {
      const next = new URLSearchParams(searchParams);
      next.set('product', product.id);
      if (invalidSize) next.delete('size');
      setSearchParams(next, { replace: true });
    }
  }, [hasProducts, product, productParam, requestedSize, searchParams, setSearchParams]);

  const updateConfig = <K extends keyof FrameConfiguration>(key: K, value: FrameConfiguration[K]) => {
    const next = { ...config, [key]: value };
    setConfig(next);
    if (key === 'sizeId' || key === 'mat' || key === 'caption') {
      const cell = getCanonicalCellSize(product, next);
      setPhotos((current) => current.map((photo) => ({ ...photo, transform: clampTransform(photo.transform, photo.width, photo.height, cell.width, cell.height) })));
    }
  };

  const chooseSize = (sizeId: string) => {
    updateConfig('sizeId', sizeId);
    const next = new URLSearchParams(searchParams);
    next.set('product', product.id);
    next.set('size', sizeId);
    setSearchParams(next, { replace: true });
  };

  const updateTransform = (index: number, transform: PhotoTransform) => {
    const cell = getCanonicalCellSize(product, config);
    setPhotos((current) => current.map((photo, photoIndex) => photoIndex === index
      ? { ...photo, transform: clampTransform(transform, photo.width, photo.height, cell.width, cell.height) }
      : photo));
  };

  const resetDesign = () => {
    uploadGeneration.current += 1;
    setUploading(false);
    const previous = { config, photos };
    DRAFT_CACHE.delete(product.id);
    for (let index = 0; index < requiredPhotos; index += 1) PHOTO_LIBRARY[index] = undefined;
    setConfig(initialConfig(product));
    setPhotos(Array.from({ length: requiredPhotos }, (_, index) => createSamplePhoto(index)));
    setActivePhoto(0);
    const next = new URLSearchParams(searchParams);
    next.delete('size');
    setSearchParams(next, { replace: true });
    notify('This design was reset.', {
      label: 'Undo',
      onClick: () => {
        DRAFT_CACHE.set(product.id, previous);
        if (activeProductId.current === product.id) {
          previous.photos.forEach((photo, index) => { if (photo.custom) PHOTO_LIBRARY[index] = photo; });
          setConfig(previous.config);
          setPhotos(previous.photos);
          setActivePhoto(0);
        }
      },
    }, 'info');
  };

  const openFilePicker = (index?: number) => {
    uploadTargetRef.current = index ?? null;
    setUploadTarget(index ?? null);
    window.setTimeout(() => fileInput.current?.click(), 0);
  };

  const processFiles = async (fileList: FileList | File[], target: number | null) => {
    const files = Array.from(fileList);
    if (!files.length || uploading) return;
    const generation = ++uploadGeneration.current;
    const targetProduct = product.id;
    const targetPhotoCount = requiredPhotos;
    let targets: number[];
    if (target !== null) targets = [target];
    else if (requiredPhotos === 1) targets = [activePhoto];
    else {
      const empty = photos.map((photo, index) => !photo.custom ? index : -1).filter((index) => index >= 0);
      const filled = photos.map((photo, index) => photo.custom ? index : -1).filter((index) => index >= 0);
      targets = [...empty, ...filled];
    }
    const selected = files.slice(0, targets.length);
    if (files.length > targets.length) notify(`This design has room for ${requiredPhotos} ${requiredPhotos === 1 ? 'photo' : 'photos'}. We’ll use the first ${targets.length}.`, undefined, 'info');
    setUploading(true);
    const results = await Promise.allSettled(selected.map((file, index) => readPhotoFile(file, index)));
    if (generation !== uploadGeneration.current || activeProductId.current !== targetProduct) return;
    if (targetPhotoCount !== requiredPhotoCount.current) {
      setUploading(false);
      notify('This frame’s photo layout changed while your files were being prepared. Please add them again.', undefined, 'warning');
      return;
    }
    const replacements = new Map<number, StudioPhoto>();
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') replacements.set(targets[index], result.value);
      else notify(result.reason instanceof Error ? result.reason.message : 'That photo couldn’t be uploaded.', undefined, 'warning');
    });
    if (replacements.size) {
      setPhotos((current) => current.map((photo, index) => replacements.get(index) ?? photo));
      setActivePhoto(targets[0]);
      notify(`${replacements.size} ${replacements.size === 1 ? 'photo' : 'photos'} added. Drag or use arrow keys to find the perfect crop.`);
    }
    setUploading(false);
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    const target = uploadTargetRef.current;
    event.target.value = '';
    if (files.length) void processFiles(files, target);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    void processFiles(event.dataTransfer.files, null);
  };

  const rotatePhoto = () => updateTransform(activePhoto, { ...active.transform, rotation: active.transform.rotation + 90 });

  const makeDraftOrder = (): Order => ({
    id: 'DESIGN-PREVIEW', createdAt: new Date().toISOString(), status: 'Pending handoff', handoffState: 'prepared', type: 'Custom order',
    customerName: '', customerPhone: '', city: '', productId: product.id, productName: product.name,
    size: `${size.label} · ${size.dimensions}`, finish: finish.name,
    mat: formatMount(product, config), caption: config.caption, captionFont: config.captionFont,
    photoFilter: config.photoFilter, giftWrap: config.giftWrap, giftNote: config.giftNote,
    quantity: config.quantity, total, photoPreparation: getPhotoPreparation(photos), design: createOrderDesign(config, photos),
  });

  const downloadSummary = async () => {
    setDownloading(true);
    try {
      await downloadDesignSummary(product, config, photos, makeDraftOrder(), settings);
      notify('Your Rida Photo Studio design PDF is ready.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'We couldn’t prepare your design PDF. Please try again.', undefined, 'warning');
    } finally {
      setDownloading(false);
    }
  };

  const quality = useMemo(() => {
    if (!active.custom) return null;
    const dpi = calculatePrintDpi(product, size.dimensions, config.mat, Boolean(config.caption.trim()), active.width, active.height, active.transform);
    const pixels = `${active.width} × ${active.height}px`;
    if (dpi === null) return { tone: 'okay', text: `Print fit will be confirmed for this custom size · ${pixels}` };
    const rounded = Math.round(dpi);
    if (dpi >= 240) return { tone: 'good', text: `Excellent for this print · ≈${rounded} DPI at current crop · ${pixels}` };
    if (dpi >= 150) return { tone: 'okay', text: `Good for this size · ≈${rounded} DPI — we’ll confirm your crop · ${pixels}` };
    return { tone: 'low', text: `Low for this crop (≈${rounded} DPI). Zoom out, choose a smaller frame, or use a larger original.` };
  }, [active, config.caption, config.mat, product, size.dimensions]);

  if (!hasProducts) {
    return <section className="studio-empty"><div className="empty-state"><span className="empty-state__icon"><Sparkles size={26} /></span><span className="eyebrow">The Custom Studio</span><h1>A new collection is being framed.</h1><p>There are no live designs to personalise right now. Please check back soon or ask us about a bespoke piece.</p><div><Link to="/collection" className="button button--outline">View collection</Link><Link to="/contact" className="button button--dark">Ask about a custom frame <ArrowRight size={16} /></Link></div></div></section>;
  }

  return (
    <>
      <section className="studio-header">
        <div className="container">
          <div className="studio-breadcrumb"><Link to="/collection"><ArrowLeft size={14} /> Collection</Link><ChevronRight size={13} /><span>Custom Studio</span></div>
          <div className="studio-header__row">
            <div><span className="eyebrow"><Sparkles size={13} /> The Custom Studio</span><h1>Let’s make it <em>yours.</em></h1><p>Your memory, your way. Every change updates your live preview.</p></div>
            <div className="studio-steps" aria-label="Order progress"><span className="done"><Check size={13} /> Choose</span><i /><span className="active">2 &nbsp;Personalise</span><i /><span>3 &nbsp;Review & order</span></div>
          </div>
        </div>
      </section>

      {hiddenPreview && <div className="studio-preview-notice" role="status"><div className="container"><Info size={15} /><span><strong>Admin preview:</strong> “{product.name}” is hidden from the public catalogue. This link is for checking its Studio design.</span><Link to="/admin?tab=products">Back to catalogue manager <ArrowRight size={14} /></Link></div></div>}

      <div className="studio-product-bar">
        <div className="container studio-product-bar__inner">
          <span>Your piece</span>
          <div className="studio-product-list" ref={productList}>
            {activeProducts.map((item) => (
              <button type="button" key={item.id} className={item.id === product.id ? 'active' : ''} aria-pressed={item.id === product.id} onClick={() => { if (item.id !== product.id) setSearchParams({ product: item.id }); }} title={item.name}>
                <img src={item.image} alt="" loading="lazy" /><span>{item.shortName}</span>
              </button>
            ))}
          </div>
          <button type="button" className={`studio-save${saved ? ' active' : ''}`} onClick={() => toggleShortlist(product.id)} aria-pressed={saved}>{saved ? 'Shortlisted ♥' : 'Shortlist ♡'}</button>
        </div>
      </div>

      <section className="studio-workspace-section">
        <div className="container studio-workspace">
          <div className="studio-preview-column">
            <div className="studio-preview-card">
              <div className="preview-toolbar">
                <span><i /> Live preview</span>
                <div>
                  <button type="button" className={background === 'wall' ? 'active' : ''} aria-pressed={background === 'wall'} onClick={() => setBackground('wall')}><Sun size={14} /> In situ</button>
                  <button type="button" className={background === 'plain' ? 'active' : ''} aria-pressed={background === 'plain'} onClick={() => setBackground('plain')}>Studio</button>
                  <button type="button" onClick={() => setExpanded(true)} aria-label="Expand preview"><Expand size={15} /></button>
                </div>
              </div>
              <FramePreview product={product} config={config} photos={photos} activeIndex={activePhoto} onSelectPhoto={setActivePhoto} onTransform={updateTransform} background={background} />
              <div className="photo-edit-toolbar">
                <span className="photo-edit-toolbar__name"><Move size={14} /> {photos.length > 1 ? `Photo ${activePhoto + 1} of ${photos.length}` : 'Drag photo to reposition'}</span>
                <div className="photo-edit-toolbar__controls">
                  <button type="button" disabled={active.transform.zoom <= 1} onClick={() => updateTransform(activePhoto, { ...active.transform, zoom: Math.max(1, Number((active.transform.zoom - 0.1).toFixed(2))) })} aria-label="Zoom out"><Minus size={14} /></button>
                  <input type="range" min="1" max="2.5" step="0.05" value={active.transform.zoom} onChange={(event) => updateTransform(activePhoto, { ...active.transform, zoom: Number(event.target.value) })} aria-label="Photo zoom" aria-valuetext={`${Math.round(active.transform.zoom * 100)} percent`} />
                  <button type="button" disabled={active.transform.zoom >= 2.5} onClick={() => updateTransform(activePhoto, { ...active.transform, zoom: Math.min(2.5, Number((active.transform.zoom + 0.1).toFixed(2))) })} aria-label="Zoom in"><Plus size={14} /></button>
                  <i />
                  <button type="button" onClick={rotatePhoto} aria-label="Rotate photo 90 degrees"><RotateCw size={15} /></button>
                  <button type="button" onClick={() => updateTransform(activePhoto, { ...DEFAULT_TRANSFORM })} aria-label="Reset photo crop"><RefreshCw size={14} /></button>
                </div>
              </div>
              <p className="preview-disclaimer"><Info size={13} /> A digital guide, not the final proof. We personally check every crop before crafting.</p>
            </div>
          </div>

          <div className="studio-controls">
            <div className="studio-controls__intro"><div className="studio-controls__intro-top"><span className="eyebrow">{product.category}</span><button type="button" className="studio-reset" onClick={resetDesign}><RefreshCw size={12} /> Start over</button></div><h2>{product.name}</h2><div><span>From {formatPrice(getStartingPrice(product))}</span>{product.reviews > 0 && <span>★ {product.rating.toFixed(1)} ({product.reviews})</span>}</div><small className="studio-draft-note">Your draft and compressed previews stay only in this tab until refresh or tab close. Attach the original files in WhatsApp.</small></div>

            <section className="custom-section">
              <div className="custom-section__heading"><span>01</span><div><h3>Add your {requiredPhotos > 1 ? 'photographs' : 'photograph'}</h3><p>{requiredPhotos > 1 ? `This piece tells your story in ${requiredPhotos} photos.` : 'Choose a clear, bright original for the best print.'}</p></div></div>
              <input ref={fileInput} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple={requiredPhotos > 1 && uploadTarget === null} onChange={onFileChange} hidden />
              <div
                className={`photo-dropzone${dragOver ? ' is-dragging' : ''}`}
                aria-busy={uploading}
                onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
              >
                <span className="photo-dropzone__icon">{uploading ? <LoaderCircle className="spin" size={23} /> : <UploadCloud size={23} />}</span>
                <div><strong>{uploading ? 'Preparing your photo…' : 'Drop your favourite here'}</strong><span>or</span><button type="button" onClick={() => openFilePicker()} disabled={uploading}>browse your device</button><small>JPG, PNG or WEBP · Up to 10 MB each{requiredPhotos > 1 ? ` · Select up to ${requiredPhotos}` : ''} · Preview only; originals stay on your device</small></div>
              </div>
              {photos.length > 1 && (
                <div className="photo-slot-list">
                  {photos.map((photo, index) => (
                    <div key={photo.id} className={`photo-slot${activePhoto === index ? ' active' : ''}`}>
                      <button type="button" className="photo-slot__select" onClick={() => setActivePhoto(index)}><img src={photo.src} alt="" /><span><strong>Photo {index + 1}</strong><small>{photo.custom ? photo.name : 'Sample — tap + to replace'}</small></span></button>
                      <button type="button" className="icon-button" onClick={() => openFilePicker(index)} aria-label={`Replace photo ${index + 1}`}>{photo.custom ? <RefreshCw size={14} /> : <Plus size={16} />}</button>
                    </div>
                  ))}
                </div>
              )}
              {active.custom ? (
                <div className="uploaded-file">
                  <img src={active.src} alt="Uploaded preview" />
                  <div><strong>{active.name}</strong><span className={`quality quality--${quality?.tone}`}><i />{quality?.text}</span></div>
                  <button type="button" className="icon-button" onClick={() => { const replacement = createSamplePhoto(activePhoto); setPhotos((current) => current.map((photo, index) => index === activePhoto ? replacement : photo)); notify('Photo removed. A sample is shown for now.'); }} aria-label="Remove uploaded photo"><Trash2 size={15} /></button>
                </div>
              ) : (
                <p className="sample-photo-note"><ImagePlus size={14} /> You’re viewing a sample photo. Upload yours to see the magic.</p>
              )}
            </section>

            <section className="custom-section">
              <div className="custom-section__heading"><span>02</span><div><h3>Choose size & finish</h3><p>Thoughtful materials, made to suit your space.</p></div></div>
              <div className="control-label" id="frame-size-label">Frame size <small>Outer frame dimensions</small></div>
              <div className="size-options" role="group" aria-labelledby="frame-size-label">
                {product.sizes.map((item) => (
                  <button type="button" key={item.id} className={item.id === config.sizeId ? 'selected' : ''} aria-pressed={item.id === config.sizeId} onClick={() => chooseSize(item.id)}><span>{item.label}</span><strong>{item.dimensions}</strong><small>{formatPrice(item.price)}</small>{item.id === config.sizeId && <Check size={13} />}</button>
                ))}
              </div>
              <div className="control-label" id="frame-finish-label">Frame finish <small>{finish.name}{finish.price > 0 ? ` · +${formatPrice(finish.price)}` : ' · Included'}</small></div>
              <div className="finish-options" role="group" aria-labelledby="frame-finish-label">
                {product.finishes.map((item) => (
                  <button type="button" key={item.id} className={item.id === config.finishId ? 'selected' : ''} onClick={() => updateConfig('finishId', item.id)} aria-label={`${item.name}${item.price ? `, plus ${formatPrice(item.price)}` : ''}`} aria-pressed={item.id === config.finishId}><span style={{ backgroundColor: item.hex }} className={item.texture === 'oak' || item.texture === 'walnut' ? 'has-grain' : ''}>{item.id === config.finishId && <Check size={14} />}</span><small>{item.name.replace('Natural ', '').replace('Champagne ', '')}</small></button>
                ))}
              </div>
              {layout.supportsMount ? <>
                <div className="control-label" id="mount-style-label">Mount style <small>Archival, acid-free board</small></div>
                <div className="mat-options" role="group" aria-labelledby="mount-style-label">
                  {MAT_OPTIONS.map((item) => (
                    <button type="button" key={item.id} className={item.id === config.mat ? 'selected' : ''} aria-pressed={item.id === config.mat} onClick={() => updateConfig('mat', item.id)}><span style={{ backgroundColor: item.hex }} className={item.id === 'none' ? 'no-mat' : ''}><i />{item.id === config.mat && <Check size={12} />}</span><small>{item.label}</small></button>
                  ))}
                </div>
              </> : <p className="mount-note"><Info size={13} /> This illuminated design is crafted without an archival mount.</p>}
            </section>

            <section className="custom-section">
              <div className="custom-section__heading"><span>03</span><div><h3>Add the personal touches</h3><p>A few words, a certain warmth — it’s all in the details.</p></div></div>
              <label className="control-label" htmlFor="frame-caption">Your caption <small>{config.caption.length}/36 · Complimentary</small></label>
              <input id="frame-caption" className="text-input" dir="auto" value={config.caption} maxLength={36} onChange={(event) => updateConfig('caption', event.target.value)} placeholder="e.g. us, always. · 14.02.2024" />
              <div className="caption-font-toggle"><span id="caption-style-label">Caption style</span><div role="group" aria-labelledby="caption-style-label"><button type="button" aria-pressed={config.captionFont === 'serif'} className={config.captionFont === 'serif' ? 'active serif' : 'serif'} onClick={() => updateConfig('captionFont', 'serif')}>Timeless serif</button><button type="button" aria-pressed={config.captionFont === 'modern'} className={config.captionFont === 'modern' ? 'active' : ''} onClick={() => updateConfig('captionFont', 'modern')}>Clean modern</button></div></div>
              <div className="control-label" id="photo-mood-label">Photo mood <small>Original file stays untouched</small></div>
              <div className="filter-options" role="group" aria-labelledby="photo-mood-label">
                {(['original', 'warm', 'monochrome'] as const).map((filter) => (
                  <button type="button" key={filter} className={config.photoFilter === filter ? 'selected' : ''} aria-pressed={config.photoFilter === filter} onClick={() => updateConfig('photoFilter', filter)}><span><img src={active.src} alt="" className={`filter-preview filter-preview--${filter}`} /></span><small>{filter === 'original' ? 'True colour' : filter === 'warm' ? 'Soft warmth' : 'Timeless B&W'}</small></button>
                ))}
              </div>
              <label className={`gift-option${config.giftWrap ? ' selected' : ''}`}>
                <input type="checkbox" checked={config.giftWrap} onChange={(event) => updateConfig('giftWrap', event.target.checked)} />
                <span className="gift-option__icon"><Gift size={20} /></span>
                <span><strong>Make it gift-ready</strong><small>Signature wrap, ribbon & handwritten note · +{formatPrice(GIFT_WRAP_PRICE)}</small></span>
                <i>{config.giftWrap && <Check size={13} />}</i>
              </label>
              {config.giftWrap && <div className="gift-note-wrap"><label className="field"><span>Your handwritten gift note <small>{config.giftNote.length}/160</small></span><textarea dir="auto" value={config.giftNote} maxLength={160} onChange={(event) => updateConfig('giftNote', event.target.value)} placeholder="A few heartfelt words, written by us for you…" rows={3} /></label></div>}
            </section>

            <section className="studio-order-card">
              <div className="quantity-row"><span>Quantity</span><div><button type="button" onClick={() => updateConfig('quantity', Math.max(1, config.quantity - 1))} disabled={config.quantity <= 1} aria-label="Decrease quantity"><Minus size={14} /></button><span>{config.quantity}</span><button type="button" onClick={() => updateConfig('quantity', Math.min(20, config.quantity + 1))} disabled={config.quantity >= 20} aria-label="Increase quantity"><Plus size={14} /></button></div></div>
              <div className="price-breakdown"><div><span>{size.label} frame · {size.dimensions}</span><span>{formatPrice(size.price)}</span></div>{finish.price > 0 && <div><span>{finish.name} finish</span><span>+{formatPrice(finish.price)}</span></div>}<div><span>Photo {photos.length > 1 ? 'prints' : 'print'} & personalisation</span><span>Included</span></div>{config.giftWrap && <div><span>Signature gift wrapping</span><span>+{formatPrice(GIFT_WRAP_PRICE)}</span></div>}</div>
              <div className="studio-total"><div><span>Estimated total</span><small>Delivery calculated on WhatsApp</small></div><strong>{formatPrice(total)}</strong></div>
              <button type="button" className="button button--dark button--full button--large" onClick={() => setReviewOpen(true)}><MessageCircle size={18} /> Review & order on WhatsApp <ArrowRight size={17} /></button>
              <button type="button" className="button button--outline button--full" onClick={downloadSummary} disabled={downloading}>{downloading ? <LoaderCircle size={16} className="spin" /> : <Download size={16} />}{downloading ? 'Creating your PDF…' : 'Download design as PDF'}</button>
              <div className="studio-assurances"><span><BadgeCheck size={14} /> Free design proof</span><span><ShieldCheck size={14} /> Quality checked</span><span><Gift size={14} /> Gift-ready</span></div>
            </section>
            <button type="button" className="studio-help" onClick={() => startWhatsApp(settings, `Hello Rida Photo Studio! I’m customising the ${product.name} and would love a designer’s advice. 🤎`)}><span><MessageCircle size={18} /></span><div><strong>Need a second pair of eyes?</strong><small>Chat with a Rida studio designer on WhatsApp</small></div><ArrowRight size={16} /></button>
          </div>
        </div>
      </section>

      <div className="studio-mobile-bar"><div><small>Estimated total</small><strong>{formatPrice(total)}</strong></div><button type="button" className="button button--dark" onClick={() => setReviewOpen(true)}><MessageCircle size={16} /> Review & order</button></div>

      <OrderReviewModal open={reviewOpen} onClose={() => setReviewOpen(false)} product={product} config={config} photos={photos} />

      <AnimatePresence>
        {expanded && (
          <motion.div ref={expandedDialogRef} className="expanded-preview" role="dialog" aria-modal="true" aria-label="Expanded frame preview" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="expanded-preview__top"><span>Rida Photo Studio · Live design preview</span><button type="button" className="icon-button" onClick={() => setExpanded(false)} aria-label="Close expanded preview"><X /></button></div>
            <FramePreview product={product} config={config} photos={photos} activeIndex={activePhoto} onSelectPhoto={setActivePhoto} onTransform={updateTransform} background={background} expanded />
            <p><Move size={14} /> Drag your photo to adjust · Close when you’re happy</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
