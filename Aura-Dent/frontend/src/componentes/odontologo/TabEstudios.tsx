import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { Eye, FileText, Trash2, Upload } from 'lucide-react';
import {
  EstudioContenido,
  EstudioDocumento,
  obtenerEstudioContenido,
  TipoEstudio,
  TratamientoPaciente
} from '../../api/ficha_odontologo';
import { Selector } from '../Selector';

const TIPOS_ESTUDIO: { valor: TipoEstudio; etiqueta: string }[] = [
  { valor: 'RADIOGRAFIA', etiqueta: 'Radiografía' },
  { valor: 'CONSENTIMIENTO', etiqueta: 'Consentimiento informado' },
  { valor: 'OTRO', etiqueta: 'Otro documento' }
];

interface Props {
  tratamientos: TratamientoPaciente[];
  estudios: EstudioDocumento[];
  onIrATratamientos: () => void;
  onAgregar: (datos: {
    tratamientoId: string;
    tipo: TipoEstudio;
    titulo: string;
    archivoNombre: string;
    archivoMime: string;
    archivoContenido: string;
  }) => Promise<void>;
  onEliminar: (estudioId: string) => Promise<void>;
}

export function TabEstudios({
  tratamientos,
  estudios,
  onIrATratamientos,
  onAgregar,
  onEliminar
}: Props) {
  const [tratamientoId, setTratamientoId] = useState('');
  const [tipo, setTipo] = useState<TipoEstudio>('RADIOGRAFIA');
  const [titulo, setTitulo] = useState('');
  const [archivo, setArchivo] = useState<{
    nombre: string;
    mime: string;
    contenido: string;
  } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState<EstudioContenido | null>(null);
  const [cargandoVista, setCargandoVista] = useState(false);
  const archivoInputRef = useRef<HTMLInputElement>(null);

  const MIMES_PERMITIDOS = new Set(['image/png', 'image/jpeg', 'image/webp', 'application/pdf']);

  function manejarArchivo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      setArchivo(null);
      return;
    }
    if (!MIMES_PERMITIDOS.has(file.type)) {
      setError('Formato no permitido. Solo se aceptan imágenes PNG, JPG, WEBP o PDF.');
      setArchivo(null);
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('El archivo supera el tamaño máximo permitido de 5 MB.');
      setArchivo(null);
      e.target.value = '';
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setArchivo({
        nombre: file.name,
        mime: file.type || 'application/octet-stream',
        contenido: String(reader.result ?? '')
      });
    };
    reader.readAsDataURL(file);
  }

  async function manejarSubir(e: FormEvent) {
    e.preventDefault();
    if (!tratamientoId || !titulo.trim() || !archivo) {
      setError('Selecciona el procedimiento, escribe un título y adjunta el archivo.');
      return;
    }
    setError(null);
    setGuardando(true);
    try {
      await onAgregar({
        tratamientoId,
        tipo,
        titulo: titulo.trim(),
        archivoNombre: archivo.nombre,
        archivoMime: archivo.mime,
        archivoContenido: archivo.contenido
      });
      setTitulo('');
      setArchivo(null);
      if (archivoInputRef.current) archivoInputRef.current.value = '';
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  async function abrirEstudio(estudioId: string) {
    setCargandoVista(true);
    setError(null);
    try {
      setVistaPrevia(await obtenerEstudioContenido(estudioId));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargandoVista(false);
    }
  }

  async function manejarEliminar(estudioId: string) {
    setError(null);
    try {
      await onEliminar(estudioId);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="ficha-tarjeta">
      <div className="ficha-tarjeta-cabecera">
        <div>
          <span className="ficha-eyebrow">IMÁGENES Y CONSENTIMIENTOS</span>
          <h2>Estudios y documentos</h2>
        </div>
      </div>
      <p className="subtitulo mb-4">
        Visualiza todas las radiografías y gestiona los consentimientos informados por cada
        procedimiento.
      </p>

      {tratamientos.length === 0 ? (
        <div className="ficha-aviso-vacio">
          <p>
            Registra al menos un procedimiento en Tratamientos para adjuntar radiografías y
            consentimientos.
          </p>
          <button type="button" className="boton-secundario mt-3" onClick={onIrATratamientos}>
            Ir a Tratamientos
          </button>
        </div>
      ) : (
        <>
          <form className="bg-canvas rounded-card-sm p-4 mb-5 flex flex-col gap-4" onSubmit={manejarSubir}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                Procedimiento asociado
                <Selector
                  value={tratamientoId}
                  onChange={(e) => setTratamientoId(e.target.value)}
                  required
                >
                  <option value="">Selecciona un procedimiento</option>
                  {tratamientos.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.procedimiento}
                      {t.piezaDental ? ` (Pieza ${t.piezaDental})` : ''}
                    </option>
                  ))}
                </Selector>
              </label>
              <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                Tipo de documento
                <Selector
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as TipoEstudio)}
                >
                  {TIPOS_ESTUDIO.map((t) => (
                    <option key={t.valor} value={t.valor}>
                      {t.etiqueta}
                    </option>
                  ))}
                </Selector>
              </label>
              <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                Título
                <input
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ej. Radiografía periapical pieza 16"
                  required
                />
              </label>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink flex-1">
                Archivo (imagen o PDF, máx. 5 MB)
                <input ref={archivoInputRef} type="file" accept="image/png,image/jpeg,image/webp,.pdf" onChange={manejarArchivo} required />
              </label>
              <button
                type="submit"
                className="boton-primario"
                disabled={guardando || !archivo || !tratamientoId}
              >
                <Upload size={15} />
                <span>{guardando ? 'Subiendo...' : 'Adjuntar documento'}</span>
              </button>
            </div>
            {error && <p className="error">{error}</p>}
          </form>

          {estudios.length === 0 ? (
            <p className="dato-secundario">Aún no hay estudios ni consentimientos adjuntos.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {estudios.map((est) => (
                <li
                  key={est.id}
                  className="bg-canvas rounded-card-sm p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-soft-meadow text-deep-ink shrink-0">
                      <FileText size={16} />
                    </span>
                    <div>
                      <strong className="text-deep-ink">{est.titulo}</strong>
                      <div className="dato-secundario">
                        {TIPOS_ESTUDIO.find((x) => x.valor === est.tipo)?.etiqueta ?? est.tipo} ·{' '}
                        {est.procedimiento} · {est.archivoNombre}
                      </div>
                      <span className="dato-secundario">
                        {est.odontologoNombre} · {new Date(est.creadoEn).toLocaleDateString('es-PE')}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="boton-secundario"
                      disabled={cargandoVista}
                      onClick={() => void abrirEstudio(est.id)}
                    >
                      <Eye size={15} />
                      <span>Ver</span>
                    </button>
                    <button
                      type="button"
                      className="boton-secundario px-2.5 py-2"
                      onClick={() => void manejarEliminar(est.id)}
                      title="Eliminar documento"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {vistaPrevia && (
        <div className="modal-fondo" onClick={() => setVistaPrevia(null)}>
          <div className="modal modal-pdf" onClick={(e) => e.stopPropagation()}>
            <div className="encabezado-seccion">
              <h3>{vistaPrevia.titulo}</h3>
              <button
                type="button"
                className="modal-cerrar"
                onClick={() => setVistaPrevia(null)}
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>
            {['image/png', 'image/jpeg', 'image/webp'].includes(vistaPrevia.archivoMime) ? (
              <img
                src={vistaPrevia.archivoContenido}
                alt={vistaPrevia.titulo}
                className="w-full max-h-[65vh] object-contain rounded-card-sm bg-surface"
              />
            ) : vistaPrevia.archivoMime === 'application/pdf' ? (
              <iframe
                src={vistaPrevia.archivoContenido}
                title={vistaPrevia.titulo}
                className="visor-pdf"
              />
            ) : (
              <p className="aviso">Vista previa no disponible para este formato. Usa Descargar.</p>
            )}
            <div className="modal-acciones">
              <a
                href={vistaPrevia.archivoContenido}
                download={vistaPrevia.archivoNombre}
                className="boton-primario"
              >
                Descargar
              </a>
              <button
                type="button"
                className="boton-secundario"
                onClick={() => setVistaPrevia(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
