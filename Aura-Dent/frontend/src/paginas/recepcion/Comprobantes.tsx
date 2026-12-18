import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Selector } from '../../componentes/Selector';
import { combinarSinDuplicados, LIMITE_LISTADO, VerMas } from '../../componentes/VerMas';
import { useConfirmacion } from '../../componentes/Confirmacion';
import {
  anularComprobante,
  emitirComprobante,
  listarComprobantesRecepcion,
  listarPagosRecepcion
} from '../../api/recepcion';
import { Comprobante, PagoDetalle } from '../../tipos';
import { formatearSoles } from '../../catalogo_servicios';
import { generarPdfComprobante, PdfComprobanteGenerado } from '../../utilidades/comprobantePdf';
import { ModalPdfComprobante } from '../../componentes/ModalPdfComprobante';
import { soloDigitos } from '../../utilidades/validaciones';

const TIPOS: { valor: 'BOLETA' | 'FACTURA'; etiqueta: string }[] = [
  { valor: 'BOLETA', etiqueta: 'Boleta' },
  { valor: 'FACTURA', etiqueta: 'Factura' }
];

export function ComprobantesRecepcion() {
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const confirmar = useConfirmacion();
  const [comprobantes, setComprobantes] = useState<Comprobante[]>([]);
  const [emitidosIds, setEmitidosIds] = useState<Set<string>>(new Set());
  const [pagos, setPagos] = useState<PagoDetalle[]>([]);
  const [pagosBusqueda, setPagosBusqueda] = useState<PagoDetalle[]>([]);
  const [busquedaPago, setBusquedaPago] = useState('');
  const [buscandoPagos, setBuscandoPagos] = useState(false);
  const [pagoSeleccionado, setPagoSeleccionado] = useState<PagoDetalle | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [emitirAbierta, setEmitirAbierta] = useState(false);
  const [emitirForm, setEmitirForm] = useState({
    pagoId: '',
    citaId: '',
    tipo: 'BOLETA' as 'BOLETA' | 'FACTURA',
    serie: 'B001',
    rucCliente: '',
    razonSocial: ''
  });
  const [emitirCargando, setEmitirCargando] = useState(false);
  const [pdfActivo, setPdfActivo] = useState<(PdfComprobanteGenerado & { titulo: string }) | null>(null);

  const cargar = useCallback(async () => {
    if (pagina > 1) setCargandoMas(true);
    try {
      const [cs, ps, todosEmitidos] = await Promise.all([
        listarComprobantesRecepcion(pagina, busqueda, LIMITE_LISTADO),
        listarPagosRecepcion(1, '', 100),
        listarComprobantesRecepcion(1, '', 100)
      ]);
      setComprobantes((prev) => (pagina === 1 ? cs : combinarSinDuplicados(prev, cs)));
      setHayMas(cs.length === LIMITE_LISTADO);
      setPagos(ps);
      setEmitidosIds(new Set(todosEmitidos.filter((c) => c.estado === 'EMITIDO').map((c) => c.pagoId)));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
      setCargandoMas(false);
    }
  }, [pagina, busqueda]);

  const recargar = useCallback(() => {
    if (pagina !== 1) {
      setPagina(1);
    } else {
      void cargar();
    }
  }, [cargar, pagina]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    if (!emitirAbierta) return;
    const termino = busquedaPago.trim();
    const temporizador = window.setTimeout(async () => {
      setBuscandoPagos(true);
      try {
        const resultados = await listarPagosRecepcion(1, termino);
        setPagosBusqueda(resultados);
      } catch {
        setPagosBusqueda([]);
      } finally {
        setBuscandoPagos(false);
      }
    }, 250);

    return () => window.clearTimeout(temporizador);
  }, [busquedaPago, emitirAbierta]);

  useEffect(() => {
    return () => {
      if (pdfActivo) {
        URL.revokeObjectURL(pdfActivo.url);
      }
    };
  }, [pdfActivo]);

  const pagosDisponibles = useMemo(() => {
    const origen = emitirAbierta && pagosBusqueda.length > 0 ? pagosBusqueda : pagos;
    const termino = busquedaPago.trim().toLowerCase();
    return origen.filter((p) => {
      if (p.estado !== 'APROBADO' || emitidosIds.has(p.id)) {
        return false;
      }
      if (!termino) return true;
      return (
        p.pacienteNombre.toLowerCase().includes(termino) ||
        p.pacienteDni.toLowerCase().includes(termino) ||
        (p.servicio ?? '').toLowerCase().includes(termino) ||
        p.id.toLowerCase().includes(termino)
      );
    });
  }, [busquedaPago, emitirAbierta, pagos, pagosBusqueda, emitidosIds]);

  const abrirPdf = (comprobante: Comprobante, pago?: PagoDetalle | null) => {
    if (pdfActivo) {
      URL.revokeObjectURL(pdfActivo.url);
    }
    const generado = generarPdfComprobante(comprobante, pago);
    const numero = `${comprobante.serie}-${String(comprobante.correlativo).padStart(6, '0')}`;
    setPdfActivo({
      ...generado,
      titulo: `${comprobante.tipo === 'FACTURA' ? 'Factura' : 'Boleta'} ${numero}`
    });
  };

  const cerrarPdf = () => {
    if (pdfActivo) {
      URL.revokeObjectURL(pdfActivo.url);
    }
    setPdfActivo(null);
  };

  const abrirEmitir = () => {
    setEmitirForm({
      pagoId: '',
      citaId: '',
      tipo: 'BOLETA',
      serie: 'B001',
      rucCliente: '',
      razonSocial: ''
    });
    setBusquedaPago('');
    setPagoSeleccionado(null);
    setError(null);
    setEmitirAbierta(true);
  };

  const cerrarEmitir = () => {
    if (emitirCargando) return;
    setError(null);
    setEmitirAbierta(false);
  };

  const seleccionarPago = (pago: PagoDetalle) => {
    setPagoSeleccionado(pago);
    setEmitirForm((prev) => ({
      ...prev,
      pagoId: pago.id,
      citaId: pago.citaId
    }));
  };

  const limpiarPagoSeleccionado = () => {
    setPagoSeleccionado(null);
    setEmitirForm((prev) => ({
      ...prev,
      pagoId: '',
      citaId: ''
    }));
  };

  const manejarEmitir = async (evento: FormEvent) => {
    evento.preventDefault();
    setError(null);
    const serieLimpia = emitirForm.serie.trim().toUpperCase();
    const rucLimpio = emitirForm.rucCliente.trim();
    const razonLimpia = emitirForm.razonSocial.trim();
    if (!serieLimpia || serieLimpia.length > 10) {
      setError('La serie debe tener entre 1 y 10 caracteres.');
      return;
    }
    if (rucLimpio && !/^\d{11}$/.test(rucLimpio)) {
      setError('El RUC debe tener exactamente 11 dígitos.');
      return;
    }
    setEmitirCargando(true);
    try {
      const pagoAsociado = pagoSeleccionado;
      const comprobanteEmitido = await emitirComprobante({
        pagoId: emitirForm.pagoId,
        citaId: emitirForm.citaId,
        tipo: emitirForm.tipo,
        serie: serieLimpia || 'B001',
        rucCliente: rucLimpio || null,
        razonSocial: razonLimpia || null
      });
      setMensaje('Comprobante emitido correctamente.');
      setEmitirAbierta(false);
      abrirPdf(comprobanteEmitido, pagoAsociado);
      recargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEmitirCargando(false);
    }
  };

  const manejarAnular = async (id: string) => {
    const encontrado = comprobantes.find((c) => c.id === id);
    const numero = `${encontrado?.serie ?? ''}-${String(encontrado?.correlativo ?? '').padStart(6, '0')}`;
    confirmar(
      {
        titulo: 'Anular comprobante',
        descripcion: `¿Anular el comprobante ${numero}?`,
        accion: 'Anular comprobante'
      },
      async () => {
        setError(null);
        setMensaje(null);
        try {
          await anularComprobante(id);
          setMensaje('Comprobante anulado.');
          recargar();
        } catch (e) {
          setError((e as Error).message);
        }
      }
    );
  };

  return (
    <section className="panel">
      <div className="encabezado-seccion">
        <div>
          <h1>Comprobantes</h1>
          <p className="subtitulo">Boletas y facturas electrónicas emitidas.</p>
        </div>
        <button type="button" className="boton-secundario" onClick={recargar}>
          Actualizar
        </button>
        <button type="button" className="boton-primario" onClick={abrirEmitir}>
          Emitir boleta / factura
        </button>
      </div>

      {mensaje && <p className="exito">{mensaje}</p>}
      {error && !emitirAbierta && <p className="error">{error}</p>}

      <label className="campo-busqueda">
        Buscar comprobante
        <input
          type="search"
          value={busqueda}
          onChange={(e) => {
            setPagina(1);
            setBusqueda(e.target.value);
          }}
          placeholder="Serie, correlativo, paciente, DNI o RUC..."
        />
      </label>

      {cargando ? (
        <p className="subtitulo">Cargando comprobantes...</p>
      ) : comprobantes.length === 0 ? (
        <p className="subtitulo">Aún no hay comprobantes emitidos.</p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Serie - Correlativo</th>
                <th>Tipo</th>
                <th>Paciente</th>
                <th>DNI / CE</th>
                <th>Total</th>
                <th>Estado</th>
                <th>Emitido</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {comprobantes.map((c) => {
                const pagoAsociado = pagos.find((p) => p.id === c.pagoId) ?? null;
                return (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.serie}-{String(c.correlativo).padStart(6, '0')}</strong>
                    </td>
                    <td>{c.tipo}</td>
                    <td>{pagoAsociado ? pagoAsociado.pacienteNombre : c.pagoId}</td>
                    <td className="dato-dni">{pagoAsociado?.pacienteDni ?? '—'}</td>
                    <td>{formatearSoles(c.total)}</td>
                    <td>
                      <span className={`estado ${c.estado.toLowerCase()}`}>
                        {c.estado === 'EMITIDO' ? 'Emitido' : 'Anulado'}
                      </span>
                    </td>
                    <td>{new Date(c.emitidoEn).toLocaleString('es-PE')}</td>
                    <td>
                      <div className="tabla-acciones">
                        <button
                          type="button"
                          className="boton-secundario"
                          onClick={() => abrirPdf(c, pagoAsociado)}
                        >
                          Ver PDF
                        </button>
                        {c.estado === 'EMITIDO' && (
                          <button
                            type="button"
                            className="boton-peligro"
                            onClick={() => manejarAnular(c.id)}
                          >
                            Anular
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal emitir */}
      {emitirAbierta && (
        <div className="modal-fondo" onClick={cerrarEmitir}>
          <form
            className="modal modal-form"
            onClick={(evento) => evento.stopPropagation()}
            onSubmit={manejarEmitir}
          >
            <h3>Emitir comprobante</h3>
            {error && <p className="error">{error}</p>}
            <div className="form-grid">
              <div className="ancho-completo">
                <label>
                  Buscar paciente o pago aprobado
                  <input
                    type="search"
                    value={busquedaPago}
                    onChange={(e) => setBusquedaPago(e.target.value)}
                    placeholder="Buscar por nombre, DNI o servicio..."
                  />
                </label>

                {pagoSeleccionado ? (
                  <div className="pago-seleccionado-card">
                    <div>
                      <strong>{pagoSeleccionado.pacienteNombre}</strong>
                      <div className="dato-secundario">
                        DNI: {pagoSeleccionado.pacienteDni} · {pagoSeleccionado.servicio ?? 'Consulta'} ·{' '}
                        {formatearSoles(pagoSeleccionado.monto)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="boton-secundario"
                      onClick={limpiarPagoSeleccionado}
                    >
                      Cambiar
                    </button>
                  </div>
                ) : (
                  <div className="buscador-pagos-lista" role="listbox" aria-label="Pagos aprobados disponibles">
                    {buscandoPagos ? (
                      <p className="dato-secundario px-3 py-2">Buscando pagos...</p>
                    ) : pagosDisponibles.length === 0 ? (
                      <p className="dato-secundario px-3 py-2">
                        No se encontraron pagos aprobados disponibles.
                      </p>
                    ) : (
                      pagosDisponibles.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="buscador-pagos-item"
                          onClick={() => seleccionarPago(p)}
                        >
                          <strong>{p.pacienteNombre}</strong>
                          <span className="dato-secundario">
                            DNI: {p.pacienteDni} · {p.servicio ?? 'Consulta'} · {formatearSoles(p.monto)} ({p.metodo})
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <label>
                Tipo
                <Selector
                  value={emitirForm.tipo}
                  onChange={(e) =>
                    setEmitirForm((prev) => ({
                      ...prev,
                      tipo: e.target.value as 'BOLETA' | 'FACTURA',
                      serie: e.target.value === 'FACTURA' ? 'F001' : 'B001'
                    }))
                  }
                >
                  {TIPOS.map((t) => (
                    <option key={t.valor} value={t.valor}>
                      {t.etiqueta}
                    </option>
                  ))}
                </Selector>
              </label>
              <label>
                Serie
                <input
                  value={emitirForm.serie}
                  maxLength={10}
                  onChange={(e) => setEmitirForm((prev) => ({ ...prev, serie: e.target.value }))}
                />
              </label>
              <label className="ancho-completo">
                RUC del cliente
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={11}
                  value={emitirForm.rucCliente}
                  onChange={(e) =>
                    setEmitirForm((prev) => ({ ...prev, rucCliente: soloDigitos(e.target.value) }))
                  }
                  placeholder="Opcional (11 dígitos)"
                />
              </label>
              <label className="ancho-completo">
                Razón social
                <input
                  value={emitirForm.razonSocial}
                  maxLength={150}
                  onChange={(e) => setEmitirForm((prev) => ({ ...prev, razonSocial: e.target.value }))}
                  placeholder="Opcional"
                />
              </label>
            </div>
            <div className="modal-acciones">
              <button type="button" className="boton-secundario" onClick={cerrarEmitir}>
                Cancelar
              </button>
              <button
                type="submit"
                className="boton-primario"
                disabled={emitirCargando || !emitirForm.pagoId}
              >
                {emitirCargando ? 'Emitiendo...' : 'Emitir'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal vista previa PDF */}
      <ModalPdfComprobante pdf={pdfActivo} onCerrar={cerrarPdf} />

      <VerMas
        hayMas={hayMas}
        cargando={cargandoMas}
        cantidadMostrada={comprobantes.length}
        onVerMas={() => setPagina((p) => p + 1)}
      />
    </section>
  );
}
