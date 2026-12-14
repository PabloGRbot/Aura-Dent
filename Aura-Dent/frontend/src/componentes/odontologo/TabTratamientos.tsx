import { FormEvent, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  EstadoTratamiento,
  TratamientoPaciente
} from '../../api/ficha_odontologo';
import { CATALOGO_SERVICIOS, formatearSoles } from '../../catalogo_servicios';
import { Selector } from '../Selector';

const ESTADOS: { valor: EstadoTratamiento; etiqueta: string }[] = [
  { valor: 'PLANIFICADO', etiqueta: 'Planificado' },
  { valor: 'EN_CURSO', etiqueta: 'En curso' },
  { valor: 'COMPLETADO', etiqueta: 'Completado' }
];

interface Props {
  tratamientos: TratamientoPaciente[];
  onAgregar: (datos: {
    procedimiento: string;
    piezaDental?: string | null;
    precio: number;
    descripcionSesiones?: string | null;
  }) => Promise<void>;
  onCambiarEstado: (tratamientoId: string, estado: EstadoTratamiento) => Promise<void>;
  onEliminar: (tratamientoId: string) => Promise<void>;
}

export function TabTratamientos({
  tratamientos,
  onAgregar,
  onCambiarEstado,
  onEliminar
}: Props) {
  const [procedimientoSel, setProcedimientoSel] = useState('');
  const [procedimientoOtro, setProcedimientoOtro] = useState('');
  const [piezaDental, setPiezaDental] = useState('');
  const [precio, setPrecio] = useState('');
  const [descripcionSesiones, setDescripcionSesiones] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalPlan = useMemo(
    () => tratamientos.reduce((acc, t) => acc + Number(t.precio || 0), 0),
    [tratamientos]
  );

  function seleccionarProcedimiento(valor: string) {
    setProcedimientoSel(valor);
    const encontrado = CATALOGO_SERVICIOS.find((s) => s.nombre === valor);
    if (encontrado) {
      setPrecio(encontrado.precio.toFixed(2));
    }
  }

  async function manejarGuardar(e: FormEvent) {
    e.preventDefault();
    const nombreProcedimiento =
      procedimientoSel === '__OTRO__' ? procedimientoOtro.trim() : procedimientoSel.trim();
    if (!nombreProcedimiento) {
      setError('Selecciona o ingresa un procedimiento.');
      return;
    }
    const precioNumero = Number(precio || 0);
    if (!Number.isFinite(precioNumero) || precioNumero < 0) {
      setError('Ingresa un precio válido mayor o igual a 0.');
      return;
    }

    setError(null);
    setGuardando(true);
    try {
      await onAgregar({
        procedimiento: nombreProcedimiento,
        piezaDental: piezaDental.trim() || null,
        precio: precioNumero,
        descripcionSesiones: descripcionSesiones.trim() || null
      });
      setProcedimientoSel('');
      setProcedimientoOtro('');
      setPiezaDental('');
      setPrecio('');
      setDescripcionSesiones('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  async function manejarCambioEstado(tratamientoId: string, estado: EstadoTratamiento) {
    setError(null);
    try {
      await onCambiarEstado(tratamientoId, estado);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function manejarEliminar(tratamientoId: string) {
    setError(null);
    try {
      await onEliminar(tratamientoId);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="ficha-tarjeta">
        <div className="ficha-tarjeta-cabecera">
          <div>
            <span className="ficha-eyebrow">PLAN DE TRATAMIENTO</span>
            <h2>Tratamientos y procedimientos</h2>
          </div>
          {tratamientos.length > 0 && (
            <span className="ficha-chip">Presupuesto estimado: {formatearSoles(totalPlan)}</span>
          )}
        </div>

        <details className="antecedentes-acordeon" open>
          <summary>
            <strong className="text-dental-teal">+ Agregar procedimiento al plan</strong>
          </summary>
          <form className="p-4 pt-3 flex flex-col gap-4" onSubmit={manejarGuardar}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                Procedimiento
                <Selector
                  value={procedimientoSel}
                  onChange={(e) => seleccionarProcedimiento(e.target.value)}
                  required
                >
                  <option value="">Selecciona un procedimiento</option>
                  {CATALOGO_SERVICIOS.map((s) => (
                    <option key={s.nombre} value={s.nombre}>
                      {s.nombre} ({formatearSoles(s.precio)})
                    </option>
                  ))}
                  <option value="__OTRO__">Otro procedimiento...</option>
                </Selector>
              </label>
              <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                Pieza dental
                <input
                  value={piezaDental}
                  onChange={(e) => setPiezaDental(e.target.value)}
                  placeholder="Ej. 16"
                  maxLength={20}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                Precio (S/)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={precio}
                  onChange={(e) => setPrecio(e.target.value)}
                  placeholder="300.00"
                  required
                />
              </label>
            </div>

            {procedimientoSel === '__OTRO__' && (
              <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                Nombre del procedimiento personalizado
                <input
                  value={procedimientoOtro}
                  maxLength={150}
                  onChange={(e) => setProcedimientoOtro(e.target.value)}
                  placeholder="Ej. Endodoncia unirradicular"
                  required
                />
              </label>
            )}

            <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
              Descripción y sesiones
              <textarea
                rows={2}
                value={descripcionSesiones}
                onChange={(e) => setDescripcionSesiones(e.target.value)}
                placeholder="Detalle del tratamiento, número de sesiones o indicaciones clínicas..."
              />
            </label>

            <span className="dato-secundario">Se guardará en el plan del paciente.</span>
            {error && <p className="error">{error}</p>}

            <div>
              <button type="submit" className="boton-primario" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar procedimiento'}
              </button>
            </div>
          </form>
        </details>

        <div className="mt-5">
          {tratamientos.length === 0 ? (
            <p className="dato-secundario">Aún no se han registrado procedimientos en el plan.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {tratamientos.map((t) => (
                <li
                  key={t.id}
                  className="bg-canvas rounded-card-sm p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-deep-ink">{t.procedimiento}</strong>
                      {t.piezaDental && <span className="ficha-chip">Pieza {t.piezaDental}</span>}
                      <span className="font-semibold text-deep-ink">
                        {formatearSoles(t.precio)}
                      </span>
                    </div>
                    {t.descripcionSesiones && (
                      <p className="text-body-sm text-deep-ink">{t.descripcionSesiones}</p>
                    )}
                    <span className="dato-secundario">
                      {t.odontologoNombre} · {new Date(t.creadoEn).toLocaleDateString('es-PE')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Selector
                      value={t.estado}
                      onChange={(e) =>
                        void manejarCambioEstado(t.id, e.target.value as EstadoTratamiento)
                      }
                      aria-label={`Estado de ${t.procedimiento}`}
                    >
                      {ESTADOS.map((est) => (
                        <option key={est.valor} value={est.valor}>
                          {est.etiqueta}
                        </option>
                      ))}
                    </Selector>
                    <button
                      type="button"
                      className="boton-secundario px-2.5 py-2"
                      onClick={() => void manejarEliminar(t.id)}
                      title="Eliminar procedimiento"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
