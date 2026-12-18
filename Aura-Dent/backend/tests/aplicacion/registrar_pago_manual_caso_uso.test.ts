import { RegistrarPagoManualCasoUso } from '../../src/aplicacion/casos_uso/recepcion/registrar_pago_manual_caso_uso';
import { GeneradorId } from '../../src/compartido/generador_id';
import { CitaMedica } from '../../src/dominio/modelos/cita_medica';
import { EmitirBoletaPorPagoPuerto } from '../../src/dominio/puertos/entrada/comprobante_puerto';
import { CitaRepositorioPuerto } from '../../src/dominio/puertos/salida/cita_repositorio_puerto';
import { PagoRepositorioPuerto } from '../../src/dominio/puertos/salida/pago_repositorio_puerto';

describe('RegistrarPagoManualCasoUso', () => {
  const cita = new CitaMedica(
    'cita-1',
    'paciente-1',
    'odontologo-1',
    new Date(Date.now() + 60 * 60 * 1000),
    30,
    'CONFIRMADA'
  );
  const citaRepositorio: CitaRepositorioPuerto = {
    buscarPorId: async (id) => (id === cita.id ? cita : null),
    listarPorPaciente: async () => [],
    listarParaAgenda: async () => [],
    listarTodas: async () => [],
    buscarPorOdontologoYFecha: async () => [],
    existeConflicto: async () => false,
    guardar: async () => {},
    actualizar: async () => {},
    eliminarPendientesVencidas: async () => 0
  };
  const pagoRepositorio: PagoRepositorioPuerto = {
    buscarPorId: async () => null,
    buscarPorCitaId: async () => null,
    buscarPagosPorCitaId: async () => [],
    listar: async () => [],
    guardar: async () => {},
    actualizar: async () => {}
  };
  const emitirBoleta: EmitirBoletaPorPagoPuerto = { emitirBoleta: async () => {} };
  const generadorId: GeneradorId = { generar: () => 'pago-1' };
  const casoUso = new RegistrarPagoManualCasoUso(
    citaRepositorio,
    pagoRepositorio,
    generadorId,
    emitirBoleta
  );

  it('rechaza montos mayores a S/ 9,999.99', async () => {
    await expect(
      casoUso.registrar({ citaId: cita.id, monto: 10000, metodo: 'EFECTIVO' })
    ).rejects.toThrow('El monto no puede exceder S/ 9,999.99.');
    await expect(
      casoUso.registrar({ citaId: cita.id, monto: 9999.995, metodo: 'EFECTIVO' })
    ).rejects.toThrow('El monto no puede exceder S/ 9,999.99.');
  });

  it('rechaza montos no positivos o no finitos', async () => {
    await expect(
      casoUso.registrar({ citaId: cita.id, monto: 0, metodo: 'EFECTIVO' })
    ).rejects.toThrow('El monto debe ser positivo.');
    await expect(
      casoUso.registrar({ citaId: cita.id, monto: Number.NaN, metodo: 'EFECTIVO' })
    ).rejects.toThrow('El monto debe ser positivo.');
  });

  it('acepta hasta el monto máximo y redondea a dos decimales', async () => {
    const pago = await casoUso.registrar({
      citaId: cita.id,
      monto: 9999.994,
      metodo: 'EFECTIVO'
    });
    expect(pago.monto).toBe(9999.99);
  });
});
