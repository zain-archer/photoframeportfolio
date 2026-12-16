import { useState } from 'react';
import { ArrowDownToLine, LoaderCircle } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { downloadPortfolio } from '../lib/pdf';

export function PortfolioButton({ className = 'button button--outline', label = 'Download portfolio' }: { className?: string; label?: string }) {
  const { products, settings, notify } = useStudio();
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await downloadPortfolio(products, settings);
      notify('Your Rida Photo Studio portfolio is ready.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'We couldn’t prepare the PDF just now. Please try again.', undefined, 'warning');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button type="button" className={className} onClick={handleDownload} disabled={loading}>
      {loading ? <LoaderCircle size={16} className="spin" /> : <ArrowDownToLine size={16} />}
      {loading ? 'Preparing your PDF…' : label}
    </button>
  );
}
