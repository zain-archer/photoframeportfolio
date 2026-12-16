import { ArrowLeft, Image } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return <section className="not-found"><div><span><Image size={28} /></span><p className="eyebrow">404 · An empty aperture</p><h1>This memory isn’t<br /><em>in this frame.</em></h1><p>The page you’re looking for may have moved. Let’s take you back to the beautiful things.</p><Link to="/" className="button button--dark"><ArrowLeft size={16} /> Back to the studio</Link></div></section>;
}
