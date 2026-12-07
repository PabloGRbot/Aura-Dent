import { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './componentes/Layout';
import { RutaProtegida } from './componentes/RutaProtegida';
import { ConfiguracionAdmin } from './paginas/admin/Configuracion';
import { ComprobantesAdmin } from './paginas/admin/Comprobantes';
import { PagosAdmin } from './paginas/admin/Pagos';
import { DevolucionesAdmin } from './paginas/admin/Devoluciones';
import { UsuariosAdmin } from './paginas/admin/Usuarios';
import { HistorialPaciente } from './paginas/HistorialPaciente';
import { ComprobantesPaciente } from './paginas/paciente/Comprobantes';
import { RegistrarCita } from './paginas/paciente/RegistrarCita';
import { InicioPublico } from './paginas/InicioPublico';
import { Login } from './paginas/Login';
import { MiCuenta } from './paginas/MiCuenta';
import { MiAgenda } from './paginas/odontologo/MiAgenda';
import { NotasClinicas } from './paginas/odontologo/NotasClinicas';
import { PacientesOdontologo } from './paginas/odontologo/Pacientes';
import { FichaPacienteOdontologo } from './paginas/odontologo/FichaPaciente';
import { MisCitas } from './paginas/MisCitas';
import { PaginaPlaceholder } from './paginas/PaginaPlaceholder';
import { Panel } from './paginas/Panel';
import { Registro } from './paginas/Registro';
import { AgendaRecepcion } from './paginas/recepcion/Agenda';
import { PagosRecepcion } from './paginas/recepcion/Pagos';
import { DevolucionesRecepcion } from './paginas/recepcion/Devoluciones';
import { PacientesRecepcion } from './paginas/recepcion/Pacientes';
import { ComprobantesRecepcion } from './paginas/recepcion/Comprobantes';
import { Rol } from './tipos';

function areaPrivada(rol: Rol, contenido: ReactNode) {
  return (
    <RutaProtegida roles={[rol]}>
      <Layout>{contenido}</Layout>
    </RutaProtegida>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<InicioPublico />} />
      <Route path="/login" element={<Login />} />
      <Route path="/registro" element={<Registro />} />

      <Route path="/paciente" element={areaPrivada('Paciente', <Panel />)} />
      <Route
        path="/paciente/registrar-cita"
        element={areaPrivada('Paciente', <RegistrarCita />)}
      />
      <Route path="/paciente/mis-citas" element={areaPrivada('Paciente', <MisCitas />)} />
      <Route
        path="/paciente/historial"
        element={areaPrivada('Paciente', <HistorialPaciente />)}
      />
      <Route
        path="/paciente/comprobantes"
        element={areaPrivada('Paciente', <ComprobantesPaciente />)}
      />
      <Route path="/paciente/mi-cuenta" element={areaPrivada('Paciente', <MiCuenta />)} />
      <Route path="/paciente/:seccion" element={areaPrivada('Paciente', <PaginaPlaceholder />)} />

      <Route path="/odontologo" element={areaPrivada('Odontologo', <Panel />)} />
      <Route
        path="/odontologo/mi-agenda"
        element={areaPrivada('Odontologo', <MiAgenda />)}
      />
      <Route
        path="/odontologo/notas"
        element={areaPrivada('Odontologo', <NotasClinicas />)}
      />
      <Route
        path="/odontologo/pacientes"
        element={areaPrivada('Odontologo', <PacientesOdontologo />)}
      />
      <Route
        path="/odontologo/pacientes/:id"
        element={areaPrivada('Odontologo', <FichaPacienteOdontologo />)}
      />
      <Route path="/odontologo/mi-cuenta" element={areaPrivada('Odontologo', <MiCuenta />)} />
      <Route
        path="/odontologo/:seccion"
        element={areaPrivada('Odontologo', <PaginaPlaceholder />)}
      />

      <Route path="/recepcion" element={areaPrivada('Recepcion', <Panel />)} />
      <Route
        path="/recepcion/agenda"
        element={areaPrivada('Recepcion', <AgendaRecepcion />)}
      />
      <Route path="/recepcion/pagos" element={areaPrivada('Recepcion', <PagosRecepcion />)} />
      <Route
        path="/recepcion/devoluciones"
        element={areaPrivada('Recepcion', <DevolucionesRecepcion />)}
      />
      <Route
        path="/recepcion/pacientes"
        element={areaPrivada('Recepcion', <PacientesRecepcion />)}
      />
      <Route
        path="/recepcion/comprobantes"
        element={areaPrivada('Recepcion', <ComprobantesRecepcion />)}
      />
      <Route path="/recepcion/mi-cuenta" element={areaPrivada('Recepcion', <MiCuenta />)} />
      <Route path="/recepcion/:seccion" element={areaPrivada('Recepcion', <PaginaPlaceholder />)} />

      <Route path="/administrador" element={areaPrivada('Administrador', <Panel />)} />
      <Route
        path="/administrador/usuarios"
        element={areaPrivada('Administrador', <UsuariosAdmin />)}
      />
      <Route
        path="/administrador/pagos"
        element={areaPrivada('Administrador', <PagosAdmin />)}
      />
      <Route
        path="/administrador/devoluciones"
        element={areaPrivada('Administrador', <DevolucionesAdmin />)}
      />
      <Route
        path="/administrador/comprobantes"
        element={areaPrivada('Administrador', <ComprobantesAdmin />)}
      />
      <Route
        path="/administrador/configuracion"
        element={areaPrivada('Administrador', <ConfiguracionAdmin />)}
      />
      <Route
        path="/administrador/:seccion"
        element={areaPrivada('Administrador', <PaginaPlaceholder />)}
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
