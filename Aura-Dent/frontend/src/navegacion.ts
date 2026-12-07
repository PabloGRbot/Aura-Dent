import { Rol } from './tipos';

export interface OpcionMenu {
  etiqueta: string;
  ruta?: string;
  hijos?: OpcionMenu[];
}

export const RUTA_INICIO_POR_ROL: Record<Rol, string> = {
  Paciente: '/paciente',
  Odontologo: '/odontologo',
  Recepcion: '/recepcion',
  Administrador: '/administrador'
};

export const RUTA_RESERVA_PACIENTE = '/paciente/registrar-cita';

export const NOMBRE_ROL: Record<Rol, string> = {
  Paciente: 'Paciente',
  Odontologo: 'Odontólogo',
  Recepcion: 'Recepción',
  Administrador: 'Administrador'
};

export const MENU_POR_ROL: Record<Rol, OpcionMenu[]> = {
  Paciente: [
    { etiqueta: 'Inicio', ruta: '/paciente' },
    {
      etiqueta: 'Citas',
      hijos: [
        { etiqueta: 'Registrar cita', ruta: '/paciente/registrar-cita' },
        { etiqueta: 'Mis citas', ruta: '/paciente/mis-citas' }
      ]
    },
    { etiqueta: 'Historial', ruta: '/paciente/historial' },
    { etiqueta: 'Comprobantes', ruta: '/paciente/comprobantes' },
    { etiqueta: 'Mi cuenta', ruta: '/paciente/mi-cuenta' }
  ],
  Odontologo: [
    { etiqueta: 'Inicio', ruta: '/odontologo' },
    { etiqueta: 'Mi agenda', ruta: '/odontologo/mi-agenda' },
    { etiqueta: 'Notas clínicas', ruta: '/odontologo/notas' },
    { etiqueta: 'Pacientes', ruta: '/odontologo/pacientes' },
    { etiqueta: 'Mi cuenta', ruta: '/odontologo/mi-cuenta' }
  ],
  Recepcion: [
    { etiqueta: 'Inicio', ruta: '/recepcion' },
    { etiqueta: 'Agenda', ruta: '/recepcion/agenda' },
    { etiqueta: 'Pacientes', ruta: '/recepcion/pacientes' },
    { etiqueta: 'Comprobantes', ruta: '/recepcion/comprobantes' },
    {
      etiqueta: 'Pagos',
      hijos: [
        { etiqueta: 'Gestionar pagos', ruta: '/recepcion/pagos' },
        { etiqueta: 'Devoluciones', ruta: '/recepcion/devoluciones' }
      ]
    },
    { etiqueta: 'Mi cuenta', ruta: '/recepcion/mi-cuenta' }
  ],
  Administrador: [
    { etiqueta: 'Inicio', ruta: '/administrador' },
    {
      etiqueta: 'Pagos y reportes',
      hijos: [
        { etiqueta: 'Ingresos y reportes', ruta: '/administrador/pagos' },
        { etiqueta: 'Devoluciones', ruta: '/administrador/devoluciones' }
      ]
    },
    { etiqueta: 'Comprobantes', ruta: '/administrador/comprobantes' },
    { etiqueta: 'Usuarios', ruta: '/administrador/usuarios' },
    { etiqueta: 'Configuración', ruta: '/administrador/configuracion' }
  ]
};
