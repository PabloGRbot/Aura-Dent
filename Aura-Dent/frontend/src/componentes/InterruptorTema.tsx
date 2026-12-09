import { Moon, Sun } from 'lucide-react';
import { useTema } from '../contexto/ContextoTema';

interface InterruptorTemaProps {
  className?: string;
}

export function InterruptorTema({ className = '' }: InterruptorTemaProps) {
  const { esOscuro, alternarTema } = useTema();
  const etiqueta = esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={esOscuro}
      aria-label={etiqueta}
      title={etiqueta}
      onClick={alternarTema}
      className={`relative inline-flex items-center justify-between w-11 h-6 px-[6px] rounded-pill border shrink-0 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hi-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
        esOscuro
          ? 'bg-white/[0.08] hover:bg-white/[0.14] border-white/15'
          : 'bg-deep-ink/[0.07] hover:bg-deep-ink/[0.12] border-deep-ink/15'
      } ${className}`}
    >
      <Sun
        size={10}
        aria-hidden="true"
        className={`pointer-events-none transition-opacity duration-200 ${
          esOscuro ? 'opacity-70 text-slate-text' : 'opacity-0'
        }`}
      />
      <Moon
        size={10}
        aria-hidden="true"
        className={`pointer-events-none transition-opacity duration-200 ${
          esOscuro ? 'opacity-0' : 'opacity-70 text-slate-text'
        }`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-[2px] top-[2px] w-[18px] h-[18px] rounded-full flex items-center justify-center shadow-sm transition-transform duration-200 ease-out ${
          esOscuro
            ? 'translate-x-5 bg-[#2a244a] text-hi-yellow ring-1 ring-white/15'
            : 'translate-x-0 bg-surface text-slate-text'
        }`}
      >
        {esOscuro ? (
          <Moon size={11} strokeWidth={2.2} />
        ) : (
          <Sun size={11} strokeWidth={2.2} />
        )}
      </span>
    </button>
  );
}
