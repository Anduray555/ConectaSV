import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App as AntApp, ConfigProvider } from 'antd'
import esES from 'antd/locale/es_ES'
import dayjs from 'dayjs'
import 'dayjs/locale/es'
import './styles/index.css'
import App from './App.jsx'
import AuthProvider from './context/AuthProvider.jsx'
import { antdTheme } from './theme/antd'

// Fechas de Ant Design (Calendar) en español y con la semana empezando el lunes.
dayjs.locale('es')

// Restos del login anterior (token en localStorage). El backend ya no los acepta; se borran
// para que no quede nada sensible guardado en el navegador.
localStorage.removeItem('token')

// ConfigProvider: tema y textos en español para los componentes de Ant Design.
// AntApp: permite usar avisos (message) y modales de Ant Design con ese tema.
// component={false}: no agrega un div con estilos propios, así las pantallas viejas no cambian.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ConfigProvider theme={antdTheme} locale={esES}>
      <AntApp component={false}>
        <BrowserRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      </AntApp>
    </ConfigProvider>
  </StrictMode>,
)
