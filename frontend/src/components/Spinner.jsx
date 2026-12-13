import { Loader2 } from 'lucide-react';

export default function Spinner({ size = 'md', label, className = 'text-indigo-600' }) {
  const sizeClass =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-8 w-8' : 'h-6 w-6';

  return (
    <div className={`inline-flex items-center justify-center gap-2 ${className}`}>
      <Loader2 className={`${sizeClass} animate-spin`} />
      {label && <span className="text-sm font-medium text-slate-600">{label}</span>}
    </div>
  );
}
