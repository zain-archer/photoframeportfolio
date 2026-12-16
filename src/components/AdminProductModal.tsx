import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ImagePlus, LoaderCircle, Plus, Trash2, Upload, X } from 'lucide-react';
import { CATEGORIES, FINISHES } from '../data/products';
import { useOverlay } from '../hooks';
import { getPhysicalAperture, parsePhysicalSize } from '../lib/frameGeometry';
import { formatPrice } from '../data/products';
import { getStartingPrice } from '../lib/pricing';
import { DEFAULT_PRODUCT_DESIGN } from '../lib/productDesign';
import { parseProduct } from '../lib/validation';
import type { Product, ProductDesign } from '../types';

interface Props {
  product: Product | null;
  open: boolean;
  onClose: () => void;
  onSave: (product: Product) => void;
}

function blankProduct(): Product {
  return {
    id: '', name: '', shortName: '', tagline: '', description: '', category: 'Wooden Classics', occasions: ['Family'],
    image: '/images/frame-heritage.webp', basePrice: 2500, rating: 0, reviews: 0,
    leadTime: '3–5 working days', active: true, featured: false, orientation: 'portrait',
    sizes: [{ id: '5x7', label: 'Petite', dimensions: '5 × 7 in', price: 2500 }],
    finishes: [FINISHES.oak, FINISHES.walnut, FINISHES.black],
    features: ['Museum-grade photo print included', 'Hand-finished with care', 'Ready to hang or stand'],
    design: { ...DEFAULT_PRODUCT_DESIGN },
  };
}

export function AdminProductModal({ product, open, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<Product>(() => product ?? blankProduct());
  const [occasions, setOccasions] = useState('');
  const [features, setFeatures] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [imageFailed, setImageFailed] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const uploadGeneration = useRef(0);
  useOverlay(open, onClose, modalRef);

  useEffect(() => {
    uploadGeneration.current += 1;
    setUploading(false);
    setError('');
    if (!open) return;
    const next = product ? structuredClone(product) : blankProduct();
    setDraft(next);
    setOccasions(next.occasions.join(', '));
    setFeatures(next.features.join('\n'));
    setImageFailed(false);
  }, [open, product]);

  const set = <K extends keyof Product>(key: K, value: Product[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError('');
    if (key === 'image') setImageFailed(false);
  };
  const setDesign = <K extends keyof ProductDesign>(key: K, value: ProductDesign[K]) => {
    setDraft((current) => {
      const design = { ...current.design, [key]: value };
      if (key === 'supportsMount' && value === false) design.defaultMat = 'none';
      if (key === 'profile' && value === 'glow') { design.supportsMount = false; design.defaultMat = 'none'; }
      return { ...current, design };
    });
  };

  const uploadImage = (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0 || file.size > 8 * 1024 * 1024) {
      setError('Choose a nonempty JPG, PNG or WEBP image up to 8 MB.');
      return;
    }
    const generation = ++uploadGeneration.current;
    setUploading(true);
    setError('');
    const reader = new FileReader();
    reader.onerror = () => { if (generation === uploadGeneration.current) { setUploading(false); setError('That image could not be read. Please try another file.'); } };
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        if (generation !== uploadGeneration.current) return;
        try {
          if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 40_000_000) throw new Error('Use an image no larger than 40 megapixels.');
          const scale = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Image processing is unavailable in this browser.');
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          const data = canvas.toDataURL('image/webp', 0.84);
          if (!data.startsWith('data:image/webp')) throw new Error('This browser could not encode the product image.');
          set('image', data);
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : 'That image could not be processed.');
        } finally { setUploading(false); }
      };
      image.onerror = () => { if (generation === uploadGeneration.current) { setUploading(false); setError('The file is not a readable image.'); } };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const baseId = draft.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom-frame';
    const sizes = draft.sizes.map((size) => ({ ...size, id: size.id.trim(), label: size.label.trim(), dimensions: size.dimensions.trim(), price: Math.round(size.price) }));
    if (sizes.some((size) => !parsePhysicalSize(size.dimensions, draft.orientation))) {
      setError('Give every size physical dimensions such as “8 × 10 in” or “20 × 25 cm” so print-quality guidance stays accurate.');
      return;
    }
    if (sizes.some((size) => {
      const aperture = getPhysicalAperture({ ...draft, sizes }, size.dimensions, draft.design.supportsMount ? draft.design.defaultMat : 'none', false);
      return !aperture || aperture.width < 0.75 || aperture.height < 0.75;
    })) {
      setError('One of these sizes is too small for the selected frame and mount layout. Choose larger physical dimensions.');
      return;
    }
    const candidate = {
      ...draft,
      id: draft.id || `${baseId}-${Date.now().toString(36).slice(-5)}`,
      shortName: draft.shortName.trim() || draft.name.trim().split(/\s+/)[0],
      name: draft.name.trim(), tagline: draft.tagline.trim(), description: draft.description.trim(),
      basePrice: Math.min(...sizes.map((size) => size.price)), sizes,
      rating: draft.reviews > 0 ? draft.rating : 0,
      occasions: occasions.split(',').map((item) => item.trim()).filter(Boolean),
      features: features.split('\n').map((item) => item.trim()).filter(Boolean),
      badge: draft.badge?.trim() || undefined,
    };
    const saved = parseProduct(candidate);
    if (!saved) {
      setError('Check the image URL, prices, finishes and required text fields. Image URLs must be local paths or secure HTTPS links.');
      return;
    }
    onSave(saved);
  };

  const availableFinishes = [...Object.values(FINISHES), ...draft.finishes.filter((item) => !Object.values(FINISHES).some((finish) => finish.id === item.id))];

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-backdrop admin-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
          <motion.div ref={modalRef} className="admin-product-modal" role="dialog" aria-modal="true" aria-labelledby="product-editor-title" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
            <div className="admin-modal-header"><div><span className="eyebrow">Catalogue manager</span><h2 id="product-editor-title">{product ? 'Edit frame' : 'Add a new frame'}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close editor"><X size={20} /></button></div>
            <form onSubmit={submit} noValidate>
              {error && <div className="admin-form-error" role="alert">{error}</div>}
              <div className="product-editor-layout">
                <div className="product-editor-image">
                  <div>{imageFailed ? <span className="product-image-fallback"><ImagePlus size={28} /><small>Preview unavailable</small></span> : <img src={draft.image} alt="Product preview" onError={() => setImageFailed(true)} />}{uploading && <span><LoaderCircle className="spin" /></span>}</div>
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => { uploadImage(event.target.files?.[0]); event.target.value = ''; }} />
                  <button type="button" className="button button--outline button--full" onClick={() => fileRef.current?.click()} disabled={uploading}><Upload size={15} /> {uploading ? 'Processing image…' : 'Upload product image'}</button>
                  <label className="field"><span>Or image URL</span><input maxLength={2000} value={draft.image.startsWith('data:') ? '' : draft.image} onChange={(event) => set('image', event.target.value)} placeholder="/images/your-frame.webp or https://…" /></label>
                  <small>JPG, PNG or WEBP up to 8 MB / 40 MP. Uploaded images are resized to WebP. Embedded images use browser storage.</small>
                </div>
                <div className="product-editor-fields">
                  <div className="form-grid">
                    <label className="field field--wide"><span>Frame name *</span><input required maxLength={120} value={draft.name} onChange={(event) => set('name', event.target.value)} placeholder="e.g. The Willow Frame" /></label>
                    <label className="field"><span>Short name *</span><input required maxLength={40} value={draft.shortName} onChange={(event) => set('shortName', event.target.value)} placeholder="Willow" /></label>
                    <label className="field"><span>Category</span><select value={draft.category} onChange={(event) => set('category', event.target.value)}>{CATEGORIES.slice(1).map((category) => <option key={category}>{category}</option>)}</select></label>
                    <label className="field field--wide"><span>One-line tagline *</span><input required maxLength={180} value={draft.tagline} onChange={(event) => set('tagline', event.target.value)} placeholder="A little poetry for the product card" /></label>
                    <label className="field field--wide"><span>Description *</span><textarea required maxLength={1200} rows={3} value={draft.description} onChange={(event) => set('description', event.target.value)} /></label>
                    <label className="field"><span>Badge <small>(optional)</small></span><input maxLength={60} value={draft.badge ?? ''} onChange={(event) => set('badge', event.target.value)} placeholder="Bestseller" /></label>
                    <label className="field"><span>Lead time</span><input maxLength={100} value={draft.leadTime} onChange={(event) => set('leadTime', event.target.value)} /></label>
                    <label className="field"><span>Orientation</span><select value={draft.orientation} onChange={(event) => set('orientation', event.target.value as Product['orientation'])}><option value="portrait">Portrait</option><option value="landscape">Landscape</option><option value="square">Square</option></select></label>
                    <label className="field"><span>Occasions <small>(comma separated)</small></span><input maxLength={300} value={occasions} onChange={(event) => setOccasions(event.target.value)} placeholder="Wedding, Anniversary" /></label>
                    <label className="field"><span>Verified rating</span><input type="number" min={0} max={5} step={0.1} disabled={draft.reviews === 0} value={draft.rating} onChange={(event) => set('rating', Number(event.target.value))} /></label>
                    <label className="field"><span>Verified review count</span><input type="number" min={0} max={1000000} step={1} value={draft.reviews} onChange={(event) => set('reviews', Math.max(0, Math.round(Number(event.target.value) || 0)))} /><small>Use genuine customer reviews only.</small></label>
                    <label className="field field--wide"><span>Included features <small>(one per line)</small></span><textarea maxLength={2000} rows={3} value={features} onChange={(event) => setFeatures(event.target.value)} /></label>
                  </div>
                  <div className="editor-subsection">
                    <div className="editor-subsection__heading"><h3>Photo layout & frame construction</h3></div>
                    <div className="form-grid editor-design-grid">
                      <label className="field"><span>Photo slots</span><select value={draft.design.photoLayout} onChange={(event) => setDesign('photoLayout', event.target.value as ProductDesign['photoLayout'])}><option value="single">1 photograph</option><option value="duo">2 photographs</option><option value="grid-four">4-photo grid</option></select></label>
                      <label className="field"><span>Frame profile</span><select value={draft.design.profile} onChange={(event) => setDesign('profile', event.target.value as ProductDesign['profile'])}><option value="classic">Classic timber</option><option value="slim">Slim gallery</option><option value="arch">Arched</option><option value="glow">Illuminated glow</option></select></label>
                      <label className="field"><span>Catalogue image fit</span><select value={draft.design.imageFit} onChange={(event) => setDesign('imageFit', event.target.value as ProductDesign['imageFit'])}><option value="cover">Fill image area</option><option value="contain">Show full image</option></select></label>
                      <label className="field"><span>Default mount</span><select disabled={!draft.design.supportsMount} value={draft.design.supportsMount ? draft.design.defaultMat : 'none'} onChange={(event) => setDesign('defaultMat', event.target.value as ProductDesign['defaultMat'])}><option value="ivory">Warm ivory</option><option value="white">Gallery white</option><option value="sand">Soft sand</option><option value="none">No mount</option></select></label>
                    </div>
                    <label className="editor-mount-toggle"><input type="checkbox" checked={draft.design.supportsMount} disabled={draft.design.profile === 'glow'} onChange={(event) => setDesign('supportsMount', event.target.checked)} /><span>Customers can choose a mount</span></label>
                  </div>
                  <div className="editor-subsection">
                    <div className="editor-subsection__heading"><h3>Sizes & prices</h3><button type="button" onClick={() => set('sizes', [...draft.sizes, { id: `size-${Date.now().toString(36)}`, label: 'Custom', dimensions: '10 × 12 in', price: getStartingPrice(draft) + 1000 }])}><Plus size={14} /> Add size</button></div>
                    {draft.sizes.map((size, index) => (
                      <div className="size-editor-row" key={size.id}>
                        <input aria-label={`Size ${index + 1} label`} required maxLength={80} value={size.label} onChange={(event) => set('sizes', draft.sizes.map((item, i) => i === index ? { ...item, label: event.target.value } : item))} placeholder="Label" />
                        <input aria-label={`Size ${index + 1} physical dimensions`} required maxLength={60} value={size.dimensions} onChange={(event) => set('sizes', draft.sizes.map((item, i) => i === index ? { ...item, dimensions: event.target.value } : item))} placeholder="8 × 10 in" />
                        <label><span>Rs.</span><input aria-label={`Size ${index + 1} price`} required min={1} max={10000000} type="number" value={size.price} onChange={(event) => set('sizes', draft.sizes.map((item, i) => i === index ? { ...item, price: Number(event.target.value) } : item))} /></label>
                        <button type="button" className="icon-button" disabled={draft.sizes.length === 1} onClick={() => set('sizes', draft.sizes.filter((_, i) => i !== index))} aria-label={`Remove size ${index + 1}`}><Trash2 size={15} /></button>
                      </div>
                    ))}
                    <small>Customer starting price (lowest size + included finish): <strong>{formatPrice(getStartingPrice(draft))}</strong>.</small>
                  </div>
                  <div className="editor-subsection"><h3>Available finishes</h3><div className="finish-checkboxes">{availableFinishes.map((finish) => { const selected = draft.finishes.some((item) => item.id === finish.id); return <label key={finish.id} className={selected ? 'checked' : ''}><input type="checkbox" checked={selected} disabled={selected && draft.finishes.length === 1} onChange={(event) => { if (event.target.checked && !selected) set('finishes', [...draft.finishes, finish]); if (!event.target.checked && draft.finishes.length > 1) set('finishes', draft.finishes.filter((item) => item.id !== finish.id)); }} /><i style={{ background: finish.hex }} /><span>{finish.name}</span><small>{finish.price ? `+${formatPrice(finish.price)}` : 'Included'}</small></label>; })}</div></div>
                  <div className="editor-toggles"><label><input type="checkbox" checked={draft.active} onChange={(event) => set('active', event.target.checked)} /><span><strong>Visible in catalogue</strong><small>Customers can view and customise this piece</small></span></label><label><input type="checkbox" checked={draft.featured} onChange={(event) => set('featured', event.target.checked)} /><span><strong>Feature on homepage</strong><small>Show among the most-loved pieces</small></span></label></div>
                </div>
              </div>
              <div className="admin-modal-footer"><span><ImagePlus size={14} /> Changes appear across the demo website and PDF after saving.</span><div><button type="button" className="button button--ghost" onClick={onClose}>Cancel</button><button type="submit" className="button button--dark" disabled={uploading}>{product ? 'Save changes' : 'Add to catalogue'}</button></div></div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
