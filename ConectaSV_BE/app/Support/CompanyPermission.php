<?php

namespace App\Support;

/**
 * Permisos que puede tener un rol interno de empresa (lista aprobada el 2026-12-14).
 *
 * Dashboard y "Perfil de empresa" (solo ver) los tiene todo miembro, incluso sin rol: no son
 * permisos. El owner tiene siempre todos.
 *
 * REGLA: cada pantalla o función nueva de empresa necesita aquí sus permisos (y en GROUPS, en
 * REQUIRES si dependen de "ver", y en ConectaSV_FE/src/utils/permisos.js) para poder darla en los
 * roles. Documentos SS y Mensajes todavía son de demostración en el frontend: sus permisos ya
 * existen para mostrar u ocultar la pantalla y sus acciones, y protegerán sus rutas cuando
 * tengan backend.
 */
final class CompanyPermission
{
    public const COMPANY_EDIT = 'company.edit';

    public const OFFERS_VIEW = 'offers.view';
    public const OFFERS_DRAFT = 'offers.draft';
    public const OFFERS_PUBLISH = 'offers.publish';
    public const OFFERS_DELETE = 'offers.delete';

    public const APPLICATIONS_VIEW = 'applications.view';
    public const APPLICATIONS_MANAGE = 'applications.manage';

    public const INTERVIEWS_VIEW = 'interviews.view';
    public const INTERVIEWS_MANAGE = 'interviews.manage';
    public const NOTES_VIEW = 'notes.view';
    public const NOTES_CREATE = 'notes.create';
    public const NOTES_UPDATE = 'notes.update';
    public const NOTES_DELETE = 'notes.delete';

    public const TRACKING_VIEW = 'tracking.view';
    public const TRACKING_TASKS = 'tracking.tasks';
    public const TRACKING_VALIDATE = 'tracking.validate';
    public const TRACKING_REPORTS = 'tracking.reports';

    public const DOCUMENTS_VIEW = 'documents.view';
    public const DOCUMENTS_MANAGE = 'documents.manage';

    public const MESSAGES_VIEW = 'messages.view';
    public const MESSAGES_SEND = 'messages.send';

    public const TEAM_INVITE = 'team.invite';
    public const TEAM_ASSIGN = 'team.assign';
    public const TEAM_ROLES = 'team.roles';

    /** Cualquiera de estos permisos da acceso a la pantalla "Equipo". */
    public const TEAM_ANY = [self::TEAM_INVITE, self::TEAM_ASSIGN, self::TEAM_ROLES];

    /**
     * Catálogo agrupado por pantalla, en el orden del menú de empresa (así lo muestra la matriz de roles).
     * El frontend lo recibe tal cual (GET /api/company/roles y el detalle de empresa del admin).
     */
    public const GROUPS = [
        ['screen' => 'Mis Ofertas', 'description' => 'Vacantes de empleo, prácticas y servicio social', 'permissions' => [
            self::OFFERS_VIEW => 'Ver ofertas',
            self::OFFERS_DRAFT => 'Crear y editar borradores',
            self::OFFERS_PUBLISH => 'Publicar, cerrar y reabrir (y editar publicadas)',
            self::OFFERS_DELETE => 'Eliminar borradores',
        ]],
        ['screen' => 'Candidatos', 'description' => 'Postulaciones de estudiantes a las ofertas', 'permissions' => [
            self::APPLICATIONS_VIEW => 'Ver candidatos',
            self::APPLICATIONS_MANAGE => 'Cambiar estado (primera entrevista, seleccionar, rechazar)',
        ]],
        // La primera entrevista se da desde Candidatos; aquí se gestionan las siguientes.
        ['screen' => 'Entrevistas', 'description' => 'Entrevistas agendadas y apuntes de los entrevistadores', 'permissions' => [
            self::INTERVIEWS_VIEW => 'Ver entrevistas',
            self::INTERVIEWS_MANAGE => 'Agendar otra entrevista, reprogramar, cancelar y cambiar estado',
            self::NOTES_VIEW => 'Ver apuntes',
            self::NOTES_CREATE => 'Crear apuntes',
            self::NOTES_UPDATE => 'Editar sus apuntes',
            self::NOTES_DELETE => 'Borrar sus apuntes',
        ]],
        ['screen' => 'Seguimiento', 'description' => 'Avance de los seleccionados en servicio social: bitácoras y entregables', 'permissions' => [
            self::TRACKING_VIEW => 'Ver seguimientos',
            self::TRACKING_TASKS => 'Gestionar tareas (entregables)',
            self::TRACKING_VALIDATE => 'Validar horas y entregas',
            self::TRACKING_REPORTS => 'Generar y subir reportes',
        ]],
        ['screen' => 'Documentos SS', 'description' => 'Expedientes de servicio social de los estudiantes', 'permissions' => [
            self::DOCUMENTS_VIEW => 'Ver documentos',
            self::DOCUMENTS_MANAGE => 'Generar y cargar documentos',
        ]],
        ['screen' => 'Mensajes', 'description' => 'Conversaciones con los estudiantes', 'permissions' => [
            self::MESSAGES_VIEW => 'Ver conversaciones',
            self::MESSAGES_SEND => 'Enviar mensajes',
        ]],
        ['screen' => 'Perfil de empresa', 'description' => 'Información pública y logo de la empresa', 'permissions' => [
            self::COMPANY_EDIT => 'Editar datos y logo',
        ]],
        ['screen' => 'Equipo', 'description' => 'Miembros, invitaciones y roles', 'permissions' => [
            self::TEAM_INVITE => 'Invitar y desactivar miembros',
            self::TEAM_ASSIGN => 'Asignar roles',
            self::TEAM_ROLES => 'Crear, editar y borrar roles',
        ]],
    ];

    /** Lo que un permiso necesita para tener sentido (por ejemplo, publicar sin ver ofertas no). */
    private const REQUIRES = [
        self::OFFERS_DRAFT => self::OFFERS_VIEW,
        self::OFFERS_PUBLISH => self::OFFERS_VIEW,
        self::OFFERS_DELETE => self::OFFERS_VIEW,
        self::APPLICATIONS_MANAGE => self::APPLICATIONS_VIEW,
        self::INTERVIEWS_MANAGE => self::INTERVIEWS_VIEW,
        // Los apuntes se ven dentro de la pestaña Entrevistas.
        self::NOTES_VIEW => self::INTERVIEWS_VIEW,
        self::NOTES_CREATE => self::NOTES_VIEW,
        self::NOTES_UPDATE => self::NOTES_VIEW,
        self::NOTES_DELETE => self::NOTES_VIEW,
        self::TRACKING_TASKS => self::TRACKING_VIEW,
        self::TRACKING_VALIDATE => self::TRACKING_VIEW,
        self::TRACKING_REPORTS => self::TRACKING_VIEW,
        self::DOCUMENTS_MANAGE => self::DOCUMENTS_VIEW,
        self::MESSAGES_SEND => self::MESSAGES_VIEW,
    ];

    /** @return list<string> */
    public static function all(): array
    {
        return array_merge(...array_map(fn ($g) => array_keys($g['permissions']), self::GROUPS));
    }

    /** Catálogo para el frontend: [{ screen, description, permissions: [{ key, label }] }]. */
    public static function catalog(): array
    {
        return array_map(fn ($g) => [
            'screen' => $g['screen'],
            'description' => $g['description'],
            'permissions' => array_map(
                fn ($key, $label) => ['key' => $key, 'label' => $label],
                array_keys($g['permissions']),
                $g['permissions'],
            ),
        ], self::GROUPS);
    }

    /**
     * Agrega lo que cada permiso requiere, quita repetidos y ordena como el catálogo.
     *
     * @param  list<string>  $permissions
     * @return list<string>
     */
    public static function normalize(array $permissions): array
    {
        // Las dependencias pueden encadenarse (crear apunte -> ver apuntes -> ver entrevistas).
        $permissions = array_values($permissions);
        for ($i = 0; $i < count($permissions); $i++) {
            $required = self::REQUIRES[$permissions[$i]] ?? null;
            if ($required && ! in_array($required, $permissions, true)) {
                $permissions[] = $required;
            }
        }

        return array_values(array_intersect(self::all(), $permissions));
    }
}
