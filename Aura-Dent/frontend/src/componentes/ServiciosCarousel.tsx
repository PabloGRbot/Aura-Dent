import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { CATALOGO_SERVICIOS } from '../catalogo_servicios';

const AUTO_MS = 4500;

export function ServiciosCarousel() {
  const [indice, setIndice] = useState(0);
  const [anchoVista, setAnchoVista] = useState<number>(
    () => (typeof window !== 'undefined' ? window.innerWidth : 1024)
  );
  const [pausado, setPausado] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const n = CATALOGO_SERVICIOS.length;

  useEffect(() => {
    const onResize = () => setAnchoVista(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const porVista = anchoVista < 768 ? 1 : anchoVista < 1024 ? 2 : 3;
  const maxIndice = Math.max(0, n - porVista);

  useEffect(() => {
    setIndice((prev) => Math.min(prev, maxIndice));
  }, [maxIndice]);

  const detener = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const reanudar = useCallback(() => {
    detener();
    if (pausado) return;
    intervalRef.current = setInterval(() => {
      setIndice((prev) => (prev >= maxIndice ? 0 : prev + 1));
    }, AUTO_MS);
  }, [detener, maxIndice, pausado]);

  useEffect(() => {
    reanudar();
    return () => detener();
  }, [reanudar, detener]);

  const irA = (nuevoIndice: number) => {
    const acotado = Math.max(0, Math.min(maxIndice, nuevoIndice));
    setIndice(acotado);
    detener();
    if (!pausado) {
      intervalRef.current = setInterval(() => {
        setIndice((prev) => (prev >= maxIndice ? 0 : prev + 1));
      }, AUTO_MS);
    }
  };

  const siguiente = () => {
    irA(indice >= maxIndice ? 0 : indice + 1);
  };

  const anterior = () => {
    irA(indice <= 0 ? maxIndice : indice - 1);
  };

  return (
    <div
      className="relative"
      role="region"
      aria-roledescription="carrusel"
      aria-label="Nuestros servicios"
    >
      <div
        className="overflow-hidden -mx-3 py-1"
        onMouseEnter={() => {
          setPausado(true);
          detener();
        }}
        onMouseLeave={() => {
          setPausado(false);
        }}
      >
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${(indice * 100) / porVista}%)` }}
        >
          {CATALOGO_SERVICIOS.map((servicio) => (
            <div
              key={servicio.nombre}
              className="shrink-0 px-3"
              style={{ width: `${100 / porVista}%` }}
            >
              <article className="h-full bg-soft-meadow rounded-card p-6 flex flex-col justify-between card-hover">
                <div>
                  <div className="w-full h-40 rounded-card-sm bg-canvas mb-5 overflow-hidden">
                    <img
                      src={servicio.imagen}
                      alt={servicio.nombre}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="badge badge-yellow">{servicio.categoria}</span>
                  </div>

                  <h3 className="font-hedvig text-heading-sm font-bold text-deep-ink mb-2">
                    {servicio.nombre}
                  </h3>
                  <p className="font-inter text-body-sm text-slate-text leading-relaxed">
                    {servicio.detalle}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-deep-ink/10 flex items-center gap-2 font-inter text-caption text-slate-text uppercase tracking-wider">
                  <Clock size={14} />
                  <span>Duración estimada · {servicio.duracion}</span>
                </div>
              </article>
            </div>
          ))}
        </div>
      </div>

      {/* Controles y paginación */}
      <div className="mt-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2" role="tablist" aria-label="Páginas de servicios">
          {Array.from({ length: maxIndice + 1 }, (_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === indice}
              aria-label={`Página ${i + 1}`}
              onClick={() => irA(i)}
              className={`h-2.5 rounded-pill transition-all duration-300 cursor-pointer border-0 ${
                i === indice ? 'w-8 bg-hi-yellow' : 'w-3 bg-slate-text/30 hover:bg-slate-text/60'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={anterior}
            aria-label="Servicio anterior"
            className="w-10 h-10 rounded-full bg-soft-meadow text-deep-ink flex items-center justify-center hover:bg-hi-yellow hover:text-brand-ink transition-colors cursor-pointer border-0"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={siguiente}
            aria-label="Siguiente servicio"
            className="w-10 h-10 rounded-full bg-brand-ink dark:bg-[#2a244a] dark:ring-1 dark:ring-inset dark:ring-white/15 text-white flex items-center justify-center hover:brightness-125 transition-all cursor-pointer border-0"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
