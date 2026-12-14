import { Comprobante, TipoComprobante } from '../../../dominio/modelos/comprobante';
import { EmitirComprobantePuerto, SolicitudEmitirComprobante } from '../../../dominio/puertos/entrada/comprobante_puerto';
import { ComprobanteSalidaPuerto } from '../../../dominio/puertos/salida/comprobante_repositorio_puerto';
import { PagoRepositorioPuerto } from '../../../dominio/puertos/salida/pago_repositorio_puerto';
import { ErrorAplicacion } from '../../../compartido/error_aplicacion';
import { randomUUID } from 'crypto';

const IGV = 0.18;

export class EmitirComprobanteCasoUso implements EmitirComprobantePuerto {
  constructor(
    private readonly comprobanteRepositorio: ComprobanteSalidaPuerto,
    private readonly pagoRepositorio: PagoRepositorioPuerto
  ) {}

  async emitir(solicitud: SolicitudEmitirComprobante): Promise<Comprobante> {
    if (solicitud.tipo !== 'BOLETA' && solicitud.tipo !== 'FACTURA') {
      throw new ErrorAplicacion('El tipo de comprobante debe ser BOLETA o FACTURA.', 'DATOS_INVALIDOS');
    }
    const serie = typeof solicitud.serie === 'string' && solicitud.serie.trim() ? solicitud.serie.trim().toUpperCase() : 'B001';
    if (serie.length > 10) {
      throw new ErrorAplicacion('La serie no puede exceder 10 caracteres.', 'DATOS_INVALIDOS');
    }
    const rucCliente = typeof solicitud.rucCliente === 'string' && solicitud.rucCliente.trim() ? solicitud.rucCliente.trim() : null;
    if (rucCliente && !/^\d{11}$/.test(rucCliente)) {
      throw new ErrorAplicacion('El RUC del cliente debe tener exactamente 11 dígitos.', 'DATOS_INVALIDOS');
    }
    const razonSocial = typeof solicitud.razonSocial === 'string' && solicitud.razonSocial.trim() ? solicitud.razonSocial.trim() : null;
    if (razonSocial && razonSocial.length > 150) {
      throw new ErrorAplicacion('La razón social no puede exceder 150 caracteres.', 'DATOS_INVALIDOS');
    }

    const pago = await this.pagoRepositorio.buscarPorId(solicitud.pagoId);
    if (!pago) {
      throw new ErrorAplicacion('Pago no encontrado', 'PAGO_NO_ENCONTRADO');
    }
    if (pago.estado !== 'APROBADO') {
      throw new ErrorAplicacion('El pago no está aprobado', 'ESTADO_INVALIDO');
    }
    if(pago.citaId!==solicitud.citaId) throw new ErrorAplicacion('El pago no corresponde a esta cita.','DATOS_INVALIDOS');

    const existente = await this.comprobanteRepositorio.buscarPorPagoId(solicitud.pagoId);
    if (existente && existente.estado === 'EMITIDO') {
      throw new ErrorAplicacion('El pago ya tiene un comprobante emitido', 'COMPROBANTE_YA_EXISTE');
    }

    const total = pago.monto;
    const igv = Number((total * IGV).toFixed(2));
    const subtotal = Number((total - igv).toFixed(2));

    const correlativo = await this.comprobanteRepositorio.siguienteCorrelativo(solicitud.tipo, serie);

    const comprobante = new Comprobante(
      randomUUID(),
      solicitud.pagoId,
      solicitud.citaId,
      solicitud.tipo,
      serie,
      correlativo,
      rucCliente,
      razonSocial,
      subtotal,
      igv,
      total,
      pago.moneda,
      'EMITIDO',
      new Date()
    );

    await this.comprobanteRepositorio.guardar(comprobante);
    return comprobante;
  }
}
