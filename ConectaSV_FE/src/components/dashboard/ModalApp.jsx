import { Button, Modal } from 'antd'

// Plantilla de todos los modales de la app (diseño "modal_nueva_oferta_mejorado" del 2026-12-15):
// se abren en el centro de la pantalla (ya no como paneles laterales), con una cabecera de icono +
// título + descripción y botón cerrar, el contenido con scroll propio y un pie con "Cancelar" a la
// izquierda y las acciones a la derecha.
//
//   abierto, onCerrar
//   icono:       componente de assets/icons/dashboard/Iconos (p. ej. IconProyecto)
//   avatar:      en lugar del icono (detalle de una persona).
//   titulo, descripcion
//   etiqueta:    insignia junto al título (p. ej. el estado).
//   acciones:    botones de la derecha del pie. Un botón de envío de formulario va con
//                htmlType="submit" y form="<id del Form>", porque el pie queda fuera del <form>.
//   cancelar:    texto del botón izquierdo ('Cancelar'); null lo quita.
//   ancho:       680 por defecto (formularios); los detalles usan 760.
//   El resto de props pasa al Modal de Ant Design (afterClose, maskClosable...).
function ModalApp({
  abierto, onCerrar, icono: Icono, avatar, titulo, etiqueta, descripcion, acciones, cancelar = 'Cancelar', ancho = 680,
  className = '', children, ...props
}) {
  const hayPie = acciones || cancelar

  return (
    <Modal
      open={abierto}
      onCancel={onCerrar}
      centered
      width={ancho}
      footer={null}
      closable={false}
      title={null}
      destroyOnHidden
      // Dentro del dashboard (y no al final del <body>) para que le lleguen los estilos de
      // dashboard.css que van con ".dashboard ..." (etiquetas, estados, detalle de oferta). Va en
      // #modales-dashboard (DashboardLayout) y no en .dashboard mismo: ver el comentario de allá.
      getContainer={() => document.getElementById('modales-dashboard') ?? document.body}
      className={`modal-app ${className}`}
      {...props}
    >
      <header className="modal-app-cabecera">
        {avatar}
        {!avatar && Icono && <span className="modal-app-icono" aria-hidden="true"><Icono /></span>}
        <div className="modal-app-titulos">
          {etiqueta ? <div className="modal-app-titulo-etiqueta"><h2>{titulo}</h2>{etiqueta}</div> : <h2>{titulo}</h2>}
          {descripcion && <p>{descripcion}</p>}
        </div>
        <Button className="modal-app-cerrar" aria-label="Cerrar" onClick={onCerrar}>×</Button>
      </header>

      <div className="modal-app-cuerpo">{children}</div>

      {hayPie && (
        <footer className="modal-app-pie">
          {cancelar ? <Button type="text" onClick={onCerrar}>{cancelar}</Button> : <span />}
          {acciones && <div className="modal-app-acciones">{acciones}</div>}
        </footer>
      )}
    </Modal>
  )
}

// Grupo de campos con su título subrayado, como las secciones de la plantilla.
export function SeccionModal({ titulo, children, className = '' }) {
  return (
    <fieldset className={`modal-seccion ${className}`}>
      <legend>{titulo}</legend>
      {children}
    </fieldset>
  )
}

export default ModalApp
