import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, BarChart3, Check, CheckCircle2, ChevronRight, ClipboardList, Database, Download, Edit3, ExternalLink, Eye, FileText, Frame, LayoutDashboard, LockKeyhole, LogOut, Menu, MessageCircle, PackageCheck, Palette, Plus, RotateCcw, Search, Settings2, ShieldCheck, Star, Trash2, Type, Upload, Users, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AdminOrderDrawer } from '../components/AdminOrderDrawer';
import { AdminProductModal } from '../components/AdminProductModal';
import { Logo } from '../components/Logo';
import { PortfolioButton } from '../components/PortfolioButton';
import { useStudio } from '../context/StudioContext';
import { formatPrice } from '../data/products';
import { useOverlay } from '../hooks';
import { STORAGE_KEYS } from '../lib/config';
import { createCsv } from '../lib/export';
import { getStartingPrice } from '../lib/pricing';
import { BACKUP_VERSION, parseSettings, validateBackup } from '../lib/validation';
import type { Order, OrderStatus, Product, StudioSettings } from '../types';

type AdminTab = 'overview' | 'products' | 'orders' | 'portfolio' | 'settings';
const ORDER_STATUSES: OrderStatus[] = ['Pending handoff', 'New', 'Contacted', 'In production', 'Completed', 'Cancelled'];
const ADMIN_TABS: AdminTab[] = ['overview', 'products', 'orders', 'portfolio', 'settings'];

const tabDetails: Record<AdminTab, { title: string; subtitle: string }> = {
  overview: { title: 'Good day, Rida Studio', subtitle: 'A clear, browser-local view of your demo catalogue and customer requests.' },
  products: { title: 'Product catalogue', subtitle: 'Manage designs, physical sizes, pricing, layouts and what customers see.' },
  orders: { title: 'Orders & enquiries', subtitle: 'Requests prepared on this browser, with honest WhatsApp handoff states.' },
  portfolio: { title: 'PDF portfolio & brand', subtitle: 'Keep your downloadable collection and visual identity beautifully consistent.' },
  settings: { title: 'Studio settings', subtitle: 'Your contact details, order handoff, backups and local data retention.' },
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function AdminLogin({ onLogin }: { onLogin: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (code === 'rida2026') {
      try { window.sessionStorage.setItem(STORAGE_KEYS.adminSession, 'yes'); } catch { /* Keep in-memory access for this tab. */ }
      onLogin();
    } else setError(true);
  };
  return (
    <div className="admin-login">
      <div className="admin-login__brand"><Logo light /><div><span className="eyebrow eyebrow--light">The studio behind the studio</span><h1>Thoughtful tools for<br /><em>meaningful work.</em></h1><p>Explore catalogue management, local request workflows and live PDF generation in this browser-only demonstration.</p></div><span>Your Memories, Beautifully Framed.</span></div>
      <div className="admin-login__form-wrap"><Link to="/" className="text-link"><ArrowLeft size={15} /> Back to website</Link><form onSubmit={submit}><span className="admin-login__icon"><LockKeyhole size={23} /></span><span className="eyebrow">Demo studio access</span><h2>Welcome back.</h2><p>Enter the demo access code to explore this local workspace.</p><label className="field"><span>Access code</span><input autoFocus type="password" autoComplete="current-password" value={code} onChange={(event) => { setCode(event.target.value); setError(false); }} placeholder="Enter your access code" required aria-invalid={error} aria-describedby={error ? 'admin-login-error' : undefined} /></label>{error && <p className="form-error" id="admin-login-error" role="alert">That code doesn’t match. Please try again.</p>}<button className="button button--dark button--full button--large" type="submit">Open demo dashboard <ArrowRight size={16} /></button><div className="demo-credentials"><ShieldCheck size={15} /><span>Demo access code: <button type="button" onClick={() => setCode('rida2026')}>rida2026</button></span></div><p className="admin-login__notice">Demo authentication only. A public client-side code is not production security.</p></form><small>Browser-local demo · Rida Photo Studio</small></div>
    </div>
  );
}

function ProductionAdminNotice() {
  return <div className="admin-production-notice"><Logo /><span className="admin-login__icon"><LockKeyhole size={24} /></span><span className="eyebrow">Production studio</span><h1>Secure admin requires a backend.</h1><p>The client-side demo dashboard is disabled in production mode. Live multi-device orders, private customer records and staff access require server-side authentication, authorization and a protected database.</p><Link to="/" className="button button--dark"><ArrowLeft size={16} /> Return to the website</Link></div>;
}

function OrderTable({ items, onSelect, onStatus }: { items: Order[]; onSelect: (order: Order) => void; onStatus: (id: string, status: OrderStatus) => void }) {
  return (
    <div className="admin-table-wrap"><table className="admin-table order-table"><thead><tr><th>Request</th><th>Customer</th><th>Design</th><th>Date</th><th>Estimate</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{items.map((order) => <tr key={order.id}><td><button type="button" className="order-reference-button" onClick={() => onSelect(order)}><strong>{order.id}</strong>{order.demo && <small className="table-demo">Sample</small>}</button></td><td><strong>{order.customerName || 'Website visitor'}</strong><small>{order.city || order.type}</small></td><td><span>{order.productName}</span><small>{order.size}</small></td><td>{new Date(order.createdAt).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })}</td><td><strong>{formatPrice(order.total)}</strong></td><td><select className={`status-select status-select--${order.status.toLowerCase().replaceAll(' ', '-')}`} value={order.status} onChange={(event) => onStatus(order.id, event.target.value as OrderStatus)} aria-label={`Status for ${order.id}`}>{ORDER_STATUSES.map((status) => <option key={status}>{status}</option>)}</select></td><td><button className="icon-button" type="button" onClick={() => onSelect(order)} aria-label={`View ${order.id}`}><ChevronRight size={16} /></button></td></tr>)}</tbody></table>{!items.length && <div className="admin-empty"><ClipboardList size={26} /><h3>No matching requests.</h3><p>When a visitor prepares a request in this browser, it appears here. Opening WhatsApp never means the message was sent or confirmed.</p></div>}</div>
  );
}

export function AdminPage() {
  const studio = useStudio();
  const { products, activeProducts, orders, settings, setSettings, notify, isDemoMode } = studio;
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get('tab') as AdminTab | null;
  const tab: AdminTab = requestedTab && ADMIN_TABS.includes(requestedTab) ? requestedTab : 'overview';
  const [authenticated, setAuthenticated] = useState(() => {
    if (!isDemoMode) return false;
    try { return window.sessionStorage.getItem(STORAGE_KEYS.adminSession) === 'yes'; } catch { return false; }
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 980px)').matches);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [productSearch, setProductSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<'All' | OrderStatus>('All');
  const [settingsDraft, setSettingsDraft] = useState<StudioSettings>(settings);
  const [settingsError, setSettingsError] = useState('');
  const [subscriberCount, setSubscriberCount] = useState(0);
  const backupInput = useRef<HTMLInputElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  useOverlay(sidebarOpen && isMobile, () => setSidebarOpen(false), sidebarRef);

  useEffect(() => { document.title = 'Studio Admin Demo | Rida Photo Studio'; }, []);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 980px)');
    const update = () => { setIsMobile(media.matches); if (!media.matches) setSidebarOpen(false); };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => { setSettingsDraft(settings); }, [settings]);
  useEffect(() => {
    if (tab !== 'settings') return;
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.newsletter) ?? '[]');
      setSubscriberCount(Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string').length : 0);
    } catch { setSubscriberCount(0); }
  }, [tab]);

  const liveSelectedOrder = selectedOrder ? orders.find((order) => order.id === selectedOrder.id) ?? null : null;
  const filteredProducts = useMemo(() => products.filter((product) => [product.name, product.category, product.tagline].join(' ').toLowerCase().includes(productSearch.trim().toLowerCase())), [products, productSearch]);
  const filteredOrders = useMemo(() => orders.filter((order) => {
    if (orderFilter !== 'All' && order.status !== orderFilter) return false;
    const query = orderSearch.trim().toLowerCase();
    return !query || [order.id, order.customerName, order.customerPhone, order.customerEmail, order.productName, order.city].join(' ').toLowerCase().includes(query);
  }), [orders, orderFilter, orderSearch]);
  const realOrders = useMemo(() => orders.filter((order) => !order.demo), [orders]);
  const newCount = realOrders.filter((order) => order.status === 'New').length;
  const pendingCount = realOrders.filter((order) => order.status === 'Pending handoff').length;
  const openEstimate = realOrders.filter((order) => order.type === 'Custom order' && ['New', 'Contacted', 'In production'].includes(order.status)).reduce((sum, order) => sum + order.total, 0);
  const completedValue = realOrders.filter((order) => order.type === 'Custom order' && order.status === 'Completed').reduce((sum, order) => sum + order.total, 0);
  const demoCount = orders.length - realOrders.length;
  const archivable = realOrders.filter((order) => ['Completed', 'Cancelled'].includes(order.status) && Date.now() - Date.parse(order.createdAt) > 90 * 24 * 60 * 60 * 1000);

  if (!isDemoMode) return <ProductionAdminNotice />;
  if (!authenticated) return <AdminLogin onLogin={() => setAuthenticated(true)} />;

  const chooseTab = (next: AdminTab) => {
    setParams(next === 'overview' ? {} : { tab: next }, { replace: false });
    setSidebarOpen(false);
  };
  const openEditor = (product: Product | null) => { setEditing(product); setEditorOpen(true); };
  const saveProduct = (product: Product) => {
    if (editing) studio.updateProduct(product); else studio.addProduct(product);
    setEditorOpen(false);
    notify(editing ? `${product.name} has been updated.` : `${product.name} is now in your demo catalogue.`);
  };
  const changeStatus = (id: string, status: OrderStatus) => studio.updateOrderStatus(id, status);
  const exportCsv = () => {
    const headers = ['Reference', 'Created', 'Origin', 'Handoff', 'Customer', 'Phone', 'Email', 'City', 'Product', 'Size', 'Finish', 'Mount', 'Photo preparation', 'Quantity', 'Estimated PKR', 'Status', 'Type'];
    const rows = filteredOrders.map((order) => [order.id, order.createdAt, order.demo ? 'Fictional sample' : 'Local browser request', order.handoffState, order.customerName, order.customerPhone, order.customerEmail, order.city, order.productName, order.size, order.finish, order.mat, order.photoPreparation, order.quantity, order.total, order.status, order.type]);
    downloadBlob(new Blob([createCsv(headers, rows)], { type: 'text/csv;charset=utf-8' }), `Rida-Photo-Studio-Requests-${new Date().toISOString().slice(0, 10)}.csv`);
    notify(`${filteredOrders.length} request ${filteredOrders.length === 1 ? 'row' : 'rows'} exported with formula-safe CSV cells.`);
  };
  const downloadBackup = () => {
    const data = JSON.stringify({ brand: 'Rida Photo Studio', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), products, orders, settings }, null, 2);
    downloadBlob(new Blob([data], { type: 'application/json' }), `Rida-Photo-Studio-Backup-v${BACKUP_VERSION}-${new Date().toISOString().slice(0, 10)}.json`);
    notify('Unencrypted studio backup downloaded. Store it securely.', undefined, 'info');
  };
  const importBackup = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size === 0 || file.size > 12 * 1024 * 1024) throw new Error('Choose a nonempty Rida Photo Studio JSON backup under 12 MB.');
      const parsed: unknown = JSON.parse(await file.text());
      const result = validateBackup(parsed);
      if (!result.ok) throw new Error(result.error);
      const { products: restoredProducts, orders: restoredOrders, settings: restoredSettings } = result.data;
      if (!window.confirm(`Replace this demo workspace with ${restoredProducts.length} designs, ${restoredOrders.length} requests and the backup’s contact settings? Download a current backup first if you may need to undo this.`)) return;
      studio.restoreWorkspace(result.data);
      setSettingsDraft(restoredSettings);
      setSelectedOrder(null);
      notify('Validated backup restored as one workspace snapshot.');
    } catch (error) {
      notify(error instanceof SyntaxError ? 'That file is not readable JSON. Your current workspace was not changed.' : error instanceof Error ? error.message : 'That backup could not be restored. Nothing was changed.', undefined, 'warning');
    }
  };
  const saveSettings = (event: FormEvent) => {
    event.preventDefault();
    const valid = parseSettings(settingsDraft);
    if (!valid) { setSettingsError('Check the WhatsApp number (international digits) and email address, or leave optional channels blank.'); return; }
    setSettings(valid);
    setSettingsDraft(valid);
    setSettingsError('');
    notify('Studio settings saved across the demo website.');
  };
  const purgeOld = () => {
    if (!archivable.length || !window.confirm(`Delete ${archivable.length} completed or cancelled local request(s) older than 90 days, including their customer details?`)) return;
    studio.deleteOrders(archivable.map((order) => order.id));
    if (selectedOrder && archivable.some((order) => order.id === selectedOrder.id)) setSelectedOrder(null);
    notify(`${archivable.length} archived local request(s) securely removed from this browser.`);
  };
  const clearRealRequests = () => {
    if (!realOrders.length || !window.confirm(`Permanently delete all ${realOrders.length} non-sample request(s) and their customer details from this browser? Fictional samples will remain.`)) return;
    studio.deleteOrders(realOrders.map((order) => order.id));
    setSelectedOrder(null);
    notify('All local customer request records were deleted.', undefined, 'info');
  };

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Frame, count: products.length },
    { id: 'orders', label: 'Orders & enquiries', icon: ClipboardList, count: newCount + pendingCount },
    { id: 'portfolio', label: 'PDF portfolio', icon: FileText },
    { id: 'settings', label: 'Settings & data', icon: Settings2 },
  ];

  return (
    <div className="admin-shell">
      {sidebarOpen && isMobile && <button data-overlay-backdrop className="admin-sidebar-backdrop" type="button" onClick={() => setSidebarOpen(false)} aria-label="Close admin navigation" />}
      <aside ref={sidebarRef} className={`admin-sidebar${sidebarOpen ? ' is-open' : ''}`} role={isMobile ? 'dialog' : undefined} aria-modal={isMobile && sidebarOpen ? true : undefined} aria-label="Admin navigation" aria-hidden={isMobile && !sidebarOpen} inert={isMobile && !sidebarOpen}>
        <div className="admin-sidebar__brand"><Logo light /><button type="button" className="icon-button admin-sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close admin navigation"><X size={19} /></button></div>
        <span className="admin-sidebar__label">Demo studio workspace</span>
        <nav>{navItems.map((item) => <button type="button" key={item.id} className={tab === item.id ? 'active' : ''} aria-current={tab === item.id ? 'page' : undefined} onClick={() => chooseTab(item.id)}><item.icon size={18} /><span>{item.label}</span>{item.count !== undefined && item.count > 0 && <i>{item.count}</i>}</button>)}</nav>
        <div className="admin-sidebar__portfolio"><FileText size={20} /><strong>2026 Collection</strong><p>Your catalogue, ready to share.</p><button type="button" onClick={() => chooseTab('portfolio')}>View portfolio <ArrowUpRight size={14} /></button></div>
        <div className="admin-sidebar__bottom"><Link to="/"><ExternalLink size={16} /> View demo website</Link><button type="button" onClick={() => { try { window.sessionStorage.removeItem(STORAGE_KEYS.adminSession); } catch { /* Storage unavailable. */ } setAuthenticated(false); }}><LogOut size={16} /> Sign out</button><div><span>RS</span><p><strong>Rida Photo Studio</strong><small>Demo administrator</small></p></div></div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar"><div><button type="button" className="icon-button admin-mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open admin navigation" aria-expanded={sidebarOpen}><Menu size={20} /></button><span>Rida Photo Studio</span><ChevronRight size={13} /><strong>{tabDetails[tab].title}</strong></div><div><span className="admin-live-dot"><i /> Browser-local demo</span><Link to="/" className="icon-button" title="Open website" aria-label="Open website"><ExternalLink size={17} /></Link></div></header>
        <div className="admin-content">
          <div className="admin-page-heading"><div><h1>{tabDetails[tab].title}</h1><p>{tabDetails[tab].subtitle}</p></div><div>{tab === 'products' && <button type="button" className="button button--dark" onClick={() => openEditor(null)}><Plus size={16} /> Add new frame</button>}{tab === 'orders' && <button type="button" className="button button--outline" onClick={exportCsv} disabled={!filteredOrders.length}><Download size={16} /> Export CSV</button>}{tab === 'overview' && <PortfolioButton className="button button--outline" />}</div></div>

          <div className="demo-banner"><div><span><Database size={16} /></span><p><strong>Demo workspace · no server connection.</strong> Metrics exclude {demoCount} fictional sample {demoCount === 1 ? 'record' : 'records'}. Requests and edits stay in this browser; opening WhatsApp is not proof of sending or payment.</p></div>{demoCount > 0 && <button type="button" onClick={() => { studio.clearDemoOrders(); if (selectedOrder?.demo) setSelectedOrder(null); notify('Fictional sample records cleared.'); }}>Clear samples <X size={14} /></button>}</div>

          {tab === 'overview' && (
            <>
              <div className="admin-stats">
                <div><span className="admin-stat-icon"><ClipboardList size={19} /></span><small>Local requests</small><strong>{realOrders.length}</strong><p><i className="dot dot--brown" /> {pendingCount} pending handoff · {newCount} new</p></div>
                <div><span className="admin-stat-icon"><BarChart3 size={19} /></span><small>Open order estimate</small><strong>{formatPrice(openEstimate)}</strong><p>{formatPrice(completedValue)} marked completed · not revenue</p></div>
                <div><span className="admin-stat-icon"><Frame size={19} /></span><small>Live designs</small><strong>{activeProducts.length}<em> / {products.length}</em></strong><p>{products.length - activeProducts.length} hidden from catalogue</p></div>
                <div><span className="admin-stat-icon"><PackageCheck size={19} /></span><small>In production</small><strong>{realOrders.filter((order) => order.status === 'In production').length}</strong><p>{realOrders.filter((order) => order.status === 'Completed').length} local requests completed</p></div>
              </div>
              <div className="admin-overview-grid">
                <section className="admin-card"><div className="admin-card__heading"><div><h2>Recent local requests</h2><p>Fictional samples are labelled and excluded from totals</p></div><button type="button" className="text-link" onClick={() => chooseTab('orders')}>View all <ArrowRight size={14} /></button></div><OrderTable items={orders.slice(0, 4)} onSelect={setSelectedOrder} onStatus={changeStatus} /></section>
                <section className="admin-card pipeline-card"><div className="admin-card__heading"><div><h2>Local request pipeline</h2><p>Excludes fictional sample records</p></div></div><div className="pipeline-list">{ORDER_STATUSES.slice(0, 5).map((status, index) => { const count = realOrders.filter((order) => order.status === status).length; const colors = ['#b48b63', '#9a7656', '#88745f', '#526958', '#2f2a25']; return <button type="button" key={status} onClick={() => { setOrderFilter(status); chooseTab('orders'); }}><div><span>{status}</span><strong>{count}</strong></div><div className="pipeline-track"><i style={{ width: `${realOrders.length ? (count / realOrders.length) * 100 : 0}%`, background: colors[index] }} /></div></button>; })}</div><div className="pipeline-tip"><MessageCircle size={17} /><p><strong>Handoff check</strong>Move a request out of “Pending handoff” only after confirming it in your actual WhatsApp conversation.</p></div></section>
              </div>
              <div className="admin-overview-grid admin-overview-grid--bottom">
                <section className="admin-card"><div className="admin-card__heading"><div><h2>Catalogue review signals</h2><p>Based on the verified ratings entered in your catalogue</p></div><button type="button" className="text-link" onClick={() => chooseTab('products')}>Manage <ArrowRight size={14} /></button></div><div className="top-products">{[...products].sort((a, b) => b.reviews - a.reviews).slice(0, 4).map((product, index) => <button type="button" key={product.id} onClick={() => openEditor(product)}><span className="top-products__rank">0{index + 1}</span><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>From {formatPrice(getStartingPrice(product))}</small></span><span className="top-products__rating">{product.reviews > 0 ? <><Star size={12} fill="currentColor" /> {product.rating.toFixed(1)}</> : 'No reviews'}</span><Edit3 size={14} /></button>)}</div></section>
                <section className="admin-card quick-actions-card"><div className="admin-card__heading"><div><h2>Quick actions</h2><p>Keep your demo studio fresh</p></div></div><button type="button" onClick={() => openEditor(null)}><span><Plus size={18} /></span><div><strong>Add a new design</strong><small>Create physical sizes, layouts and pricing</small></div><ChevronRight size={16} /></button><button type="button" onClick={() => chooseTab('portfolio')}><span><Download size={18} /></span><div><strong>Download latest portfolio</strong><small>Always reflects your live catalogue</small></div><ChevronRight size={16} /></button><button type="button" onClick={() => chooseTab('settings')}><span><Settings2 size={18} /></span><div><strong>Update WhatsApp details</strong><small>{settings.whatsapp ? 'Review the configured order handoff' : 'Setup required before customers can chat'}</small></div><ChevronRight size={16} /></button></section>
              </div>
            </>
          )}

          {tab === 'products' && (
            <section className="admin-card admin-catalogue-card">
              <div className="admin-card-toolbar"><label className="admin-search"><Search size={16} /><input value={productSearch} maxLength={80} onChange={(event) => setProductSearch(event.target.value)} placeholder="Search by name or category…" aria-label="Search products" /></label><div><span>{filteredProducts.length} of {products.length} designs</span><button type="button" className="text-link" onClick={() => { if (window.confirm('Restore the original 8-piece Rida Photo Studio collection? Your custom product edits will be replaced.')) { studio.resetProducts(); notify('Original catalogue restored.'); } }}><RotateCcw size={14} /> Restore defaults</button></div></div>
              <div className="admin-table-wrap"><table className="admin-table product-admin-table"><thead><tr><th>Frame</th><th>Category</th><th>Starting price</th><th>Options</th><th>Featured</th><th>Visible</th><th>Actions</th></tr></thead><tbody>{filteredProducts.map((product) => <tr key={product.id}><td><div className="admin-product-cell"><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>{product.badge || product.tagline}</small></span></div></td><td><span className="category-pill">{product.category}</span></td><td><strong>{formatPrice(getStartingPrice(product))}</strong></td><td>{product.sizes.length} sizes · {product.finishes.length} finishes</td><td><button type="button" className={`table-icon-toggle${product.featured ? ' active' : ''}`} onClick={() => studio.updateProduct({ ...product, featured: !product.featured })} aria-label={`${product.featured ? 'Remove' : 'Feature'} ${product.name} ${product.featured ? 'from' : 'on'} homepage`} aria-pressed={product.featured}><Star size={16} fill={product.featured ? 'currentColor' : 'none'} /></button></td><td><button type="button" role="switch" aria-label={`Show ${product.name} in catalogue`} aria-checked={product.active} className={`switch${product.active ? ' is-on' : ''}`} onClick={() => studio.updateProduct({ ...product, active: !product.active })}><i /></button></td><td><div className="table-actions"><Link to={`/studio?product=${product.id}${product.active ? '' : '&preview=1'}`} target="_blank" rel="noopener" className="icon-button" title="Preview in studio" aria-label={`Preview ${product.name} in Studio`}><Eye size={16} /></Link><button type="button" className="icon-button" onClick={() => openEditor(product)} title="Edit product" aria-label={`Edit ${product.name}`}><Edit3 size={16} /></button><button type="button" className="icon-button delete-action" onClick={() => { if (window.confirm(`Delete ${product.name}? Existing request snapshots keep their details. To temporarily remove it from sale, hide it instead.`)) { studio.deleteProduct(product.id); notify(`${product.name} removed from the catalogue.`); } }} title="Delete product" aria-label={`Delete ${product.name}`}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table>{!filteredProducts.length && <div className="admin-empty"><Search size={24} /><h3>No matching designs.</h3><p>Try a different name or category, or add a new frame.</p></div>}</div>
            </section>
          )}

          {tab === 'orders' && (
            <section className="admin-card admin-orders-card"><div className="admin-card-toolbar admin-order-toolbar"><div className="order-status-tabs" role="group" aria-label="Filter by request status">{(['All', ...ORDER_STATUSES] as const).map((status) => <button type="button" key={status} className={orderFilter === status ? 'active' : ''} aria-pressed={orderFilter === status} onClick={() => setOrderFilter(status)}>{status}<span>{status === 'All' ? orders.length : orders.filter((order) => order.status === status).length}</span></button>)}</div><label className="admin-search"><Search size={16} /><input value={orderSearch} maxLength={80} onChange={(event) => setOrderSearch(event.target.value)} placeholder="Search requests…" aria-label="Search requests" /></label></div><OrderTable items={filteredOrders} onSelect={setSelectedOrder} onStatus={changeStatus} /></section>
          )}

          {tab === 'portfolio' && (
            <div className="portfolio-admin-grid">
              <section className="admin-card portfolio-admin-preview"><div className="portfolio-admin-book"><div><span>Rida</span><small>PHOTO STUDIO</small><i>2026 COLLECTION</i></div><img src="/images/hero-frame.webp" alt="Portfolio cover" /><h3>Your Memories,<br /><em>Beautifully Framed.</em></h3><p>Personalised Photo Frames & Gifts</p></div><div className="portfolio-admin-info"><span className="status-badge status-badge--completed"><CheckCircle2 size={13} /> Generated on demand</span><h2>Your story, ready to share.</h2><p>Your PDF portfolio is generated in this browser from the active product names, descriptions, images and prices. Unavailable images get an honest placeholder instead of breaking the export.</p><ul><li><Check size={14} /> Branded editorial cover & studio story</li><li><Check size={14} /> {activeProducts.length} live designs across {Math.max(1, Math.ceil(activeProducts.length / 4))} collection spreads</li><li><Check size={14} /> Ordering guide & your latest verified contact details</li><li><Check size={14} /> Print-friendly A4 layout</li></ul><PortfolioButton className="button button--dark button--large" label="Generate & download PDF" /><small>Tip: Hide any seasonal pieces before exporting for a tailored catalogue.</small></div></section>
              <section className="admin-card brand-guidelines"><div className="admin-card__heading"><div><span className="eyebrow">Brand consistency</span><h2>Rida visual identity</h2><p>The quiet, warm foundation across every touchpoint.</p></div></div><div className="brand-type"><Type size={20} /><div><small>DISPLAY & WORDMARK</small><strong className="serif">Cormorant Garamond</strong><p>Editorial, warm and timeless — for headlines, names and meaningful words.</p></div><div><small>BODY & INTERFACE</small><strong>DM Sans</strong><p>Clean, calm and approachable — for effortless reading and ordering.</p></div></div><div className="brand-palette"><span><Palette size={18} /> Studio palette</span><div>{[['Warm ivory', '#f7f3ec'], ['Cream', '#eee6da'], ['Natural oak', '#b88958'], ['Walnut', '#583a29'], ['Espresso', '#2b211b']].map(([name, hex]) => <div key={name}><i style={{ background: hex }} /><span>{name}<small>{hex}</small></span></div>)}</div></div></section>
            </div>
          )}

          {tab === 'settings' && (
            <div className="settings-grid">
              <section className="admin-card settings-card"><div className="admin-card__heading"><div><h2>Studio & contact details</h2><p>Used across WhatsApp orders, contact pages and PDFs. Leave unavailable channels blank.</p></div></div><form onSubmit={saveSettings} noValidate>{settingsError && <p className="admin-form-error" role="alert">{settingsError}</p>}<label className="field"><span>WhatsApp business number <small>(required for live ordering)</small></span><div className="input-prefix"><span>+</span><input inputMode="tel" autoComplete="tel" maxLength={24} value={settingsDraft.whatsapp} onChange={(event) => { setSettingsDraft({ ...settingsDraft, whatsapp: event.target.value.replace(/\D/g, '') }); setSettingsError(''); }} placeholder="923001234567" /></div><small>Use a real international number without + or spaces. Empty shows a truthful setup prompt.</small></label><div className="form-grid"><label className="field"><span>Studio email <small>(optional)</small></span><input type="email" autoComplete="email" maxLength={254} value={settingsDraft.email} onChange={(event) => { setSettingsDraft({ ...settingsDraft, email: event.target.value }); setSettingsError(''); }} placeholder="hello@yourstudio.com" /></label><label className="field"><span>Instagram handle <small>(optional)</small></span><input maxLength={100} value={settingsDraft.instagram} onChange={(event) => setSettingsDraft({ ...settingsDraft, instagram: event.target.value })} placeholder="@yourstudio" /></label></div><label className="field"><span>Studio location</span><input maxLength={160} value={settingsDraft.location} onChange={(event) => setSettingsDraft({ ...settingsDraft, location: event.target.value })} /></label><label className="field"><span>Delivery note <small>{settingsDraft.deliveryNote.length}/500</small></span><textarea maxLength={500} rows={3} value={settingsDraft.deliveryNote} onChange={(event) => setSettingsDraft({ ...settingsDraft, deliveryNote: event.target.value })} /></label><button type="submit" className="button button--dark">Save studio settings <Check size={16} /></button></form></section>
              <div className="settings-side">
                <section className="admin-card data-card"><span className="admin-stat-icon"><Database size={19} /></span><h2>Portable demo backup</h2><p>Version {BACKUP_VERSION} backups contain catalogue, settings and any locally saved customer requests. Restore validates the whole file before replacing anything.</p><button type="button" className="button button--outline button--full" onClick={downloadBackup}><Download size={16} /> Download studio backup</button><input ref={backupInput} type="file" accept="application/json,.json" hidden onChange={(event) => { void importBackup(event.target.files?.[0]); event.target.value = ''; }} /><button type="button" className="button button--ghost button--full" onClick={() => backupInput.current?.click()}><Upload size={16} /> Validate & restore backup</button><div className="data-warning"><ShieldCheck size={14} /> JSON backups are <strong>not encrypted</strong> and may contain personal details. Keep them private.</div></section>
                <section className="admin-card data-card retention-card"><span className="admin-stat-icon"><Trash2 size={19} /></span><h2>Privacy & retention</h2><p>Local customer records do not sync to a server. Remove old records routinely, especially on shared devices.</p><button type="button" className="button button--outline button--full" disabled={!archivable.length} onClick={purgeOld}>Delete completed/cancelled records older than 90 days ({archivable.length})</button><button type="button" className="button button--ghost button--full" disabled={!realOrders.length} onClick={clearRealRequests}>Delete all {realOrders.length} local customer request(s)</button>{subscriberCount > 0 && <button type="button" className="text-link" onClick={() => { if (window.confirm(`Remove ${subscriberCount} demo newsletter address(es) from this browser?`)) { window.localStorage.removeItem(STORAGE_KEYS.newsletter); setSubscriberCount(0); notify('Demo newsletter addresses removed.', undefined, 'info'); } }}>Clear {subscriberCount} demo newsletter address(es)</button>}</section>
                <section className="admin-card admin-help-card"><Users size={20} /><h3>Before going live</h3><p>Connect authenticated backend storage, a verified WhatsApp Business number, transactional newsletter consent and private photo handling. This browser-only demo is not a multi-user system.</p><Link to="/" target="_blank" rel="noopener" className="text-link">Open customer website <ExternalLink size={14} /></Link></section>
              </div>
            </div>
          )}
        </div>
      </main>

      <AdminProductModal product={editing} open={editorOpen} onClose={() => setEditorOpen(false)} onSave={saveProduct} />
      <AdminOrderDrawer key={liveSelectedOrder?.id ?? 'no-order'} order={liveSelectedOrder} onClose={() => setSelectedOrder(null)} />
    </div>
  );
}
