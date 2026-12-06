// Tema de Ant Design con los mismos valores del CSS propio (styles/index.css y dashboard.css),
// para que los componentes de Ant Design se vean igual que el resto de ConectaSV.
// Ant Design se usa en las pantallas nuevas o que se reescriben; las demás siguen con su CSS.
export const antdTheme = {
  token: {
    colorPrimary: '#1a5bfa', // --celeste / --azul del dashboard
    colorLink: '#1a5bfa',
    colorSuccess: '#059669', // --verde
    colorError: '#b42318',
    colorText: '#0f1f3d', // --texto-d
    colorTextSecondary: '#64748b', // --suave-d
    colorBorder: '#dbe3ef', // --borde-d
    colorBorderSecondary: '#e3e8f0',
    colorBgLayout: '#f1f5fb', // --fondo-d
    borderRadius: 8, // --radius-control
    borderRadiusLG: 14,
    fontFamily: "'Inter', Arial, sans-serif",
    fontSize: 14,
  },
  components: {
    Table: { headerBg: '#f4f6fa', headerColor: '#64748b', rowHoverBg: '#f7f9fd' },
    Button: { fontWeight: 600 },
    Tag: { borderRadiusSM: 999 },
  },
}
