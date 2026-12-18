import { Routes, Route, Navigate } from 'react-router-dom'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import RecoverPassword from './pages/RecoverPassword'
import ResetPassword from './pages/ResetPassword'
import CompletarPerfil from './pages/CompletarPerfil'
import InvitarEquipo from './pages/InvitarEquipo'
import AceptarInvitacion from './pages/AceptarInvitacion'
import OnboardingGate from './components/login_register/OnboardingGate'

import DashboardLayout from './layouts/DashboardLayout'
import Explorar from './pages/estudiante/Explorar'
import MisPostulaciones from './pages/estudiante/MisPostulaciones'
import Mensajes from './pages/estudiante/Mensajes'
import InicioEstudiante from './pages/estudiante/InicioEstudiante'
import DocumentosSS from './pages/estudiante/DocumentosSS'
import Seguimiento from './pages/estudiante/Seguimiento'
import MiPerfil from './pages/estudiante/MiPerfil'

import DashboardEmpresa from './pages/empresa/DashboardEmpresa'
import OfertasEmpresa from './pages/empresa/OfertasEmpresa'
import CandidatosEmpresa from './pages/empresa/CandidatosEmpresa'
import EntrevistasEmpresa from './pages/empresa/EntrevistasEmpresa'
import DocumentosEmpresa from './pages/empresa/DocumentosEmpresa'
import SeguimientoEmpresa from './pages/empresa/SeguimientoEmpresa'
import MensajesEmpresa from './pages/empresa/MensajesEmpresa'
import PerfilEmpresa from './pages/empresa/PerfilEmpresa'
import MiPerfilEmpresa from './pages/empresa/MiPerfilEmpresa'
import EquipoEmpresa from './pages/empresa/EquipoEmpresa'
import PanelAdmin from './pages/admin/PanelAdmin'
import SoporteAdmin from './pages/admin/SoporteAdmin'
import UsuariosAdmin from './pages/admin/UsuariosAdmin'
import EmpresasAdmin from './pages/admin/EmpresasAdmin'
import DetalleEmpresaAdmin from './pages/admin/DetalleEmpresaAdmin'
import CatalogosAdmin from './pages/admin/catalogos/CatalogosAdmin'
import PerfilAdmin from './pages/admin/PerfilAdmin'
import ProtectedRoute from './components/login_register/ProtectedRoute'
import Calendario from './pages/Calendario'
import PublicOnlyRoute from './components/login_register/PublicOnlyRoute'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />

      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={<Register />} />
      </Route>  
      
      <Route path="/recuperar-password" element={<RecoverPassword />} />
      {/* Fuera de PublicOnlyRoute: el enlace del correo debe funcionar aunque haya una sesión
          abierta en este navegador (la página la cierra al terminar). */}
      <Route path="/restablecer-password" element={<ResetPassword />} />

      {/* Pública y fuera de PublicOnlyRoute: si alguien con sesión abre el link,
          la página le explica que debe cerrar sesión (en vez de redirigirlo sin aviso). */}
      <Route path="/invitacion/:token" element={<AceptarInvitacion />} />


      <Route element={<ProtectedRoute roles={['student']} />}>
        {/* Fuera del dashboard: se ve como un paso más del registro. */}
        <Route path="/completar-perfil" element={<CompletarPerfil />} />

        <Route element={<OnboardingGate />}>
          <Route path="/dashboard" element={<DashboardLayout rol="student" />}>
            <Route index element={<Navigate to="inicio" replace />} />
            <Route path="inicio" element={<InicioEstudiante />} />
            <Route path="explorar" element={<Explorar />} />
            <Route path="postulaciones" element={<MisPostulaciones />} />
            <Route path="calendario" element={<Calendario rol="student" />} />
            <Route path="mensajes" element={<Mensajes />} />
            <Route path="seguimiento" element={<Seguimiento />} />
            <Route path="documentos" element={<DocumentosSS />} />
            <Route path="perfil" element={<MiPerfil />} />
          </Route>
        </Route>
      </Route>
      {/* TODO BACKEND: proteger las rutas de empresa con sesión/rol reales y manejar acceso
          denegado o sesión expirada. La API debe validar la autorización en cada operación. */}
      <Route element={<ProtectedRoute roles={['company']} />}>
        {/* Fuera del dashboard, como "Completa tu perfil": solo el owner, una vez. */}
        <Route path="/invitar-equipo" element={<InvitarEquipo />} />

        <Route element={<OnboardingGate />}>
          <Route path="/empresa" element={<DashboardLayout rol="company" />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardEmpresa />} />
            <Route path="ofertas" element={<OfertasEmpresa />} />
            <Route path="candidatos" element={<CandidatosEmpresa />} />
            <Route path="entrevistas" element={<EntrevistasEmpresa />} />
            <Route path="calendario" element={<Calendario rol="company" />} />
            <Route path="seguimiento" element={<SeguimientoEmpresa />} />
            <Route path="documentos" element={<DocumentosEmpresa />} />
            <Route path="mensajes" element={<MensajesEmpresa />} />
            <Route path="perfil" element={<PerfilEmpresa />} />
            <Route path="mi-perfil" element={<MiPerfilEmpresa />} />
            <Route path="equipo" element={<EquipoEmpresa />} />
            {/* Nombre anterior de "Equipo" (por si alguien lo tiene guardado). */}
            <Route path="reclutadores" element={<Navigate to="/empresa/equipo" replace />} />
          </Route>
        </Route>
      </Route>
      {/* TODO BACKEND: proteger /admin con sesión y rol administrativo reales;
          validar permisos también en todos los endpoints, no solo en el router. */}
      <Route element={<ProtectedRoute roles={['admin']} />}>  
        <Route path="/admin" element={<DashboardLayout rol="admin" />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<PanelAdmin />} />
          <Route path="calendario" element={<Calendario rol="admin" />} />
          <Route path="soporte" element={<SoporteAdmin />} />
          <Route path="usuarios" element={<UsuariosAdmin />} />
          <Route path="empresas" element={<EmpresasAdmin />} />
          <Route path="empresas/:id" element={<DetalleEmpresaAdmin />} />
          <Route path="catalogos" element={<CatalogosAdmin />} />
          <Route path="perfil" element={<PerfilAdmin />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App

