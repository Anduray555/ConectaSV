<?php

namespace Database\Seeders;

use App\Models\Application;
use App\Models\ApplicationState;
use App\Models\CandidateNote;
use App\Models\Career;
use App\Models\Company;
use App\Models\CompanyRole;
use App\Models\Conversation;
use App\Models\Offer;
use App\Models\OfferStatus;
use App\Models\OfferType;
use App\Models\Sector;
use App\Models\StudentProfile;
use App\Models\Tag;
use App\Models\University;
use App\Models\User;
use App\Models\UserRole;
use App\Support\CompanyPermission;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

/**
 * Datos de demostración para presentar la plataforma. No corre con `db:seed`:
 *
 *     php artisan db:seed --class=DemoSeeder
 *
 * - Necesita los catálogos (migrate --seed) y DEMO_PASSWORD en el .env: es la contraseña de
 *   todas las cuentas demo y no se guarda en git.
 * - Todas las cuentas usan correos terminados en ".demo". Al volver a correrlo se borran esas
 *   cuentas (con sus empresas, ofertas y postulaciones) y se crean de nuevo; no toca nada más.
 * - Las fechas son relativas a hoy, para que las ofertas sigan abiertas el día de la demo.
 * - No envía correos: crea los registros directamente.
 *
 * Cuentas para el recorrido en vivo:
 *   sofia.ramirez@ues.demo     estudiante con postulaciones en varios estados (en NovaTech, una
 *                              entrevista ya hecha y otra presencial por venir, con apuntes)
 *                              e interés en Servicio Social (ve "Documentos SS").
 *   diego.hernandez@udb.demo   estudiante sin interés en Servicio Social (no ve "Documentos SS");
 *                              fue seleccionado en una oferta que ya se llenó.
 *   carlos.mendez@novatech.demo        owner de NovaTech, con candidatos por revisar.
 *   gabriela.flores@novatech.demo      rol "Reclutador" de NovaTech (borradores, candidatos, entrevistas,
 *                                      apuntes, mensajes, ver seguimientos; no publica). Kevin está
 *                                      "En proceso" en Soporte.
 *   Seguimiento (servicio social): Camila, seleccionada en Vida Plena (bitácora), y Laura, en
 *   Educa Futuro (entregables).
 *   lucia.portillo@educafuturo.demo    Miembro sin rol: ve el aviso de esperar rol (y Mauricio, el
 *                                      owner, el de asignarlo).
 *   rocio.alvarado@cafemontana.demo    owner de una empresa pendiente de aprobación (para el admin).
 */
class DemoSeeder extends Seeder
{
    private const DOMAIN_SUFFIX = '.demo';

    private string $password;

    /** @var array<string, User> correo => usuario */
    private array $users = [];

    /** @var array<string, Offer> clave => oferta */
    private array $offers = [];

    public function run(): void
    {
        $plain = env('DEMO_PASSWORD');
        if (! $plain) {
            $this->command?->error('Falta DEMO_PASSWORD en el .env: no se crearon datos demo.');

            return;
        }
        if (! Tag::exists() || ! Career::exists()) {
            throw new RuntimeException('Primero corre los catálogos: php artisan migrate --seed');
        }
        // Se hashea una vez; el cast "hashed" de User no vuelve a hashear un valor ya hasheado.
        $this->password = Hash::make($plain);

        DB::transaction(function () {
            $this->deletePrevious();
            $this->companies();
            $this->students();
            $this->offers();
            $this->applications();
        });

        $this->command?->info('Datos demo listos: '.count($this->users).' cuentas (contraseña: DEMO_PASSWORD).');
    }

    /**
     * Borra las cuentas demo de una corrida anterior. Se borran con Eloquent para que corra
     * User::deleting: al irse el último miembro, la empresa se borra con sus ofertas.
     */
    private function deletePrevious(): void
    {
        User::where('email', 'like', '%'.self::DOMAIN_SUFFIX)->get()->each->delete();
    }

    // ── Empresas ─────────────────────────────────────────────────

    private function companies(): void
    {
        $admin = User::whereHas('role', fn ($q) => $q->where('name', UserRole::ADMIN))->first();

        $data = [
            ['NovaTech Soluciones', 'Tecnología', 'novatech.demo', '22504100', Company::APPROVED, [
                ['carlos.mendez', 'Carlos', 'Méndez', CompanyRole::OWNER],
                ['gabriela.flores', 'Gabriela', 'Flores', CompanyRole::MEMBER, 'Reclutador'],
            ]],
            ['Constructora Cuscatlán', 'Industria', 'constructoracuscatlan.demo', '22617788', Company::APPROVED, [
                ['ernesto.villalta', 'Ernesto', 'Villalta', CompanyRole::OWNER],
            ]],
            ['Clínica Vida Plena', 'Salud', 'vidaplena.demo', '22893020', Company::APPROVED, [
                ['patricia.rivas', 'Patricia', 'Rivas', CompanyRole::OWNER],
            ]],
            ['Fundación Educa Futuro', 'Gobierno y ONG', 'educafuturo.demo', '22741515', Company::APPROVED, [
                ['mauricio.cruz', 'Mauricio', 'Cruz', CompanyRole::OWNER],
                ['lucia.portillo', 'Lucía', 'Portillo', CompanyRole::MEMBER],
            ]],
            // Pendiente: aparece en "Revisión de Empresas" del admin para aprobarla en vivo.
            ['Café Montaña Alta', 'Comercio', 'cafemontana.demo', '24401290', Company::PENDING, [
                ['rocio.alvarado', 'Rocío', 'Alvarado', CompanyRole::OWNER],
            ]],
        ];

        foreach ($data as [$name, $sector, $domain, $phone, $status, $members]) {
            $approved = $status === Company::APPROVED;
            $company = Company::create([
                'sector_id' => Sector::where('name', $sector)->value('id') ?? Sector::value('id'),
                'name' => $name,
                'web_site' => 'www.'.$domain,
                'contact_number' => $phone,
                'status' => $status,
                'reviewed_at' => $approved ? now()->subDays(20) : null,
                'reviewed_by' => $approved ? $admin?->id : null,
            ]);
            $company->forceFill(['created_at' => now()->subDays($approved ? 25 : 1)])->save();

            // Rol de ejemplo para el recorrido: prepara borradores y atiende candidatos, pero
            // no publica (eso lo hace el owner).
            $recruiter = $company->teamRoles()->create([
                'name' => 'Reclutador',
                'description' => 'Prepara ofertas como borradores y da seguimiento a los candidatos.',
                'permissions' => CompanyPermission::normalize([
                    CompanyPermission::OFFERS_DRAFT,
                    CompanyPermission::APPLICATIONS_MANAGE,
                    CompanyPermission::INTERVIEWS_MANAGE,
                    CompanyPermission::NOTES_CREATE,
                    CompanyPermission::NOTES_UPDATE,
                    CompanyPermission::NOTES_DELETE,
                    CompanyPermission::MESSAGES_SEND,
                    // Seguimiento: solo ver (decisión del 2026-12-16); validar queda para el owner.
                    CompanyPermission::TRACKING_VIEW,
                ]),
            ]);

            // Quinto dato opcional: el rol interno. Sin él, un miembro queda como "Miembro".
            foreach ($members as $member) {
                [$local, $first, $surname, $role] = $member;
                $user = $this->user(UserRole::COMPANY, "{$local}@{$domain}", $first, $surname);
                $company->members()->create([
                    'user_id' => $user->id,
                    'company_role_id' => CompanyRole::where('name', $role)->value('id'),
                    'team_role_id' => isset($member[4]) ? $recruiter->id : null,
                    'phone' => $phone,
                    'onboarded_at' => now()->subDays(20),
                ]);
            }
        }
    }

    // ── Estudiantes ──────────────────────────────────────────────

    private function students(): void
    {
        $all = [OfferType::JOB, OfferType::INTERNSHIP, OfferType::SOCIAL_SERVICE];

        // [correo, nombre, apellido, universidad, carrera, código, intereses, habilidades]
        $data = [
            ['sofia.ramirez@ues.demo', 'Sofía', 'Ramírez', 'UES', 'Ingeniería de Sistemas Informáticos', 'RR19012', $all,
                ['React', 'JavaScript', 'HTML', 'CSS', 'Laravel', 'PHP', 'SQL', 'PostgreSQL', 'Git', 'Trabajo en equipo', 'Inglés intermedio', 'Canva']],
            ['diego.hernandez@udb.demo', 'Diego', 'Hernández', 'UDB', 'Ingeniería en Ciencias de la Computación', 'HD200341', [OfferType::JOB, OfferType::INTERNSHIP],
                ['Java', 'Python', 'SQL', 'Pruebas manuales', 'Selenium', 'Git', 'Linux', 'Soporte técnico', 'Resolución de problemas']],
            ['valeria.campos@uca.demo', 'Valeria', 'Campos', 'UCA', 'Ingeniería Informática', '00231520', [OfferType::JOB, OfferType::INTERNSHIP],
                ['React', 'JavaScript', 'TypeScript', 'Node.js', 'SQL', 'Git', 'Trabajo en equipo', 'Figma', 'Inglés avanzado']],
            ['kevin.martinez@utec.demo', 'Kevin', 'Martínez', 'UTEC', 'Ingeniería en Sistemas y Computación', '2520182021', [OfferType::JOB, OfferType::SOCIAL_SERVICE],
                ['PHP', 'Laravel', 'MySQL', 'SQL', 'JavaScript', 'HTML', 'Git', 'Soporte técnico', 'Atención al cliente']],
            ['andrea.lopez@ues.demo', 'Andrea', 'López', 'UES', 'Ingeniería Civil', 'LA18044', [OfferType::INTERNSHIP, OfferType::JOB],
                ['AutoCAD', 'Civil 3D', 'Supervisión de obras', 'Topografía', 'Presupuestos de obra', 'Excel']],
            ['jose.guevara@ujmd.demo', 'José', 'Guevara', 'UJMD', 'Arquitectura', '20190877', [OfferType::JOB, OfferType::INTERNSHIP],
                ['Revit', 'SketchUp', 'AutoCAD', 'Renderizado', 'Diseño arquitectónico', 'Maquetas']],
            ['camila.reyes@uees.demo', 'Camila', 'Reyes', 'UEES', 'Doctorado en Medicina', '2021MED15', [OfferType::SOCIAL_SERVICE, OfferType::INTERNSHIP],
                ['Atención primaria', 'Promoción de la salud', 'Signos vitales', 'Primeros auxilios', 'Comunicación efectiva']],
            ['daniel.orellana@udb.demo', 'Daniel', 'Orellana', 'UDB', 'Ingeniería Biomédica', 'OD210118', [OfferType::INTERNSHIP, OfferType::SOCIAL_SERVICE],
                ['Equipo biomédico', 'Mantenimiento de equipo médico', 'Circuitos electrónicos', 'Arduino']],
            ['mariana.chavez@ues.demo', 'Mariana', 'Chávez', 'UES', 'Licenciatura en Psicología', 'CM20056', [OfferType::SOCIAL_SERVICE],
                ['Orientación y consejería', 'Comunicación efectiva', 'Trabajo en equipo', 'Google Workspace', 'HTML', 'Canva', 'Redes sociales']],
            ['fernando.pineda@esen.demo', 'Fernando', 'Pineda', 'ESEN', 'Ingeniería de Software y Negocios Digitales', '2022SW031', $all,
                ['Python', 'Análisis de datos', 'Power BI', 'SQL', 'Excel avanzado', 'Estadística', 'Git', 'Pruebas manuales']],
            ['laura.mejia@utec.demo', 'Laura', 'Mejía', 'UTEC', 'Licenciatura en Diseño Gráfico', '2540102020', [OfferType::SOCIAL_SERVICE, OfferType::JOB],
                ['Illustrator', 'Photoshop', 'Canva', 'Identidad visual', 'Redes sociales', 'Edición de video']],
        ];

        foreach ($data as [$email, $first, $surname, $uni, $career, $code, $interests, $tags]) {
            $user = $this->user(UserRole::STUDENT, $email, $first, $surname);
            $university = University::where('short_name', $uni)->firstOrFail();
            $profile = $user->studentProfile()->create([
                'university_id' => $university->id,
                'career_id' => Career::where('university_id', $university->id)->where('name', $career)->value('id')
                    ?? Career::where('university_id', $university->id)->value('id'),
                'student_code' => $code,
                'onboarded_at' => now()->subDays(15),
            ]);
            $profile->interests()->sync(OfferType::whereIn('name', $interests)->pluck('id'));
            $profile->tags()->sync($this->tagIds($tags));
        }
    }

    // ── Ofertas ──────────────────────────────────────────────────

    private function offers(): void
    {
        $job = OfferType::idOf(OfferType::JOB);
        $intern = OfferType::idOf(OfferType::INTERNSHIP);
        $social = OfferType::idOf(OfferType::SOCIAL_SERVICE);
        $d = fn (int $days) => today()->addDays($days);

        // clave => [empresa, creador, tipo, estado, datos, habilidades]
        $data = [
            'web_junior' => ['NovaTech Soluciones', 'carlos.mendez@novatech.demo', $job, OfferStatus::PUBLISHED, [
                'title' => 'Desarrollador Web Junior',
                'description' => "Buscamos una persona que se una a nuestro equipo de desarrollo para construir y mantener aplicaciones web para clientes de banca y comercio.\n\nResponsabilidades:\n- Desarrollar pantallas en React y servicios en Laravel.\n- Escribir consultas SQL y participar en las revisiones de código.\n- Trabajar con metodologías ágiles junto a diseño y QA.\n\nOfrecemos: prestaciones de ley, horario flexible y mentoría con desarrolladores senior.",
                'modality' => 'hibrido', 'department' => 'San Salvador', 'municipality' => 'San Salvador Centro',
                'salary' => 750, 'hours_per_week' => 40, 'start_date' => $d(30), 'application_deadline' => $d(14), 'slots' => 2,
            ], ['React', 'JavaScript', 'Laravel', 'PHP', 'SQL', 'Git', 'Trabajo en equipo']],

            'soporte' => ['NovaTech Soluciones', 'gabriela.flores@novatech.demo', $intern, OfferStatus::PUBLISHED, [
                'title' => 'Práctica profesional en Soporte Técnico',
                'description' => "Práctica para estudiantes de últimos años de carreras de computación. Apoyarás al equipo de infraestructura en la atención de incidencias, instalación de equipos y documentación de procesos.\n\nAl finalizar se entrega constancia de horas y carta de recomendación.",
                'modality' => 'presencial', 'department' => 'La Libertad', 'municipality' => 'Antiguo Cuscatlán',
                'salary' => 200, 'hours_per_week' => 20, 'total_hours' => 480, 'start_date' => $d(21), 'end_date' => $d(21 + 168),
                'application_deadline' => $d(5), 'slots' => 2,
            ], ['Soporte técnico', 'Linux', 'Redes (CCNA)', 'Resolución de problemas', 'Atención al cliente']],

            'digitalizacion' => ['NovaTech Soluciones', 'carlos.mendez@novatech.demo', $social, OfferStatus::PUBLISHED, [
                'title' => 'Servicio social: digitalización de procesos para ONG',
                'description' => "Proyecto de servicio social en el que apoyarás a organizaciones sin fines de lucro aliadas a digitalizar sus formularios y reportes con herramientas web sencillas.\n\nSe trabaja de forma remota con reuniones semanales de seguimiento.",
                'modality' => 'remoto', 'hours_per_week' => 10, 'total_hours' => 300, 'tracking_type' => Offer::TRACKING_DELIVERABLES,
                'start_date' => $d(20), 'end_date' => $d(20 + 210), 'application_deadline' => $d(18), 'slots' => 3,
            ], ['HTML', 'CSS', 'JavaScript', 'Google Workspace', 'Comunicación efectiva']],

            'analista' => ['NovaTech Soluciones', 'carlos.mendez@novatech.demo', $job, OfferStatus::DRAFT, [
                'title' => 'Analista de Datos Junior',
                'description' => 'Borrador: apoyo en reportes de Power BI y limpieza de datos para el área comercial.',
                'modality' => 'hibrido', 'department' => 'San Salvador', 'municipality' => 'San Salvador Centro',
                'salary' => 800, 'hours_per_week' => 40, 'start_date' => $d(45), 'application_deadline' => $d(30), 'slots' => 1,
            ], ['Python', 'Análisis de datos', 'Power BI', 'SQL']],

            // Cerrada al llenarse: su único cupo ya tiene un seleccionado (Diego).
            'qa' => ['NovaTech Soluciones', 'gabriela.flores@novatech.demo', $job, OfferStatus::CLOSED, [
                'title' => 'QA Tester Junior',
                'description' => 'Pruebas manuales y automatizadas de aplicaciones web y móviles.',
                'modality' => 'remoto', 'salary' => 650, 'hours_per_week' => 40,
                'start_date' => $d(10), 'application_deadline' => $d(3), 'slots' => 1,
            ], ['Pruebas manuales', 'Pruebas automatizadas', 'Selenium', 'Git']],

            'obras' => ['Constructora Cuscatlán', 'ernesto.villalta@constructoracuscatlan.demo', $intern, OfferStatus::PUBLISHED, [
                'title' => 'Práctica en supervisión de obras',
                'description' => "Acompaña a nuestros ingenieros residentes en proyectos habitacionales: control de avance, bitácora de obra, revisión de planos y estimaciones.\n\nIdeal para estudiantes de Ingeniería Civil o Arquitectura.",
                'modality' => 'presencial', 'department' => 'La Libertad', 'municipality' => 'Santa Tecla',
                'salary' => 250, 'hours_per_week' => 30, 'total_hours' => 500, 'start_date' => $d(25), 'end_date' => $d(25 + 120),
                'application_deadline' => $d(12), 'slots' => 2,
            ], ['Supervisión de obras', 'AutoCAD', 'Presupuestos de obra', 'Topografía', 'Excel']],

            'diseno_arq' => ['Constructora Cuscatlán', 'ernesto.villalta@constructoracuscatlan.demo', $job, OfferStatus::PUBLISHED, [
                'title' => 'Asistente de diseño arquitectónico',
                'description' => 'Elaboración de planos, modelos en Revit y renders para presentaciones a clientes.',
                'modality' => 'presencial', 'department' => 'San Salvador', 'municipality' => 'San Salvador Centro',
                'salary' => 600, 'hours_per_week' => 40, 'start_date' => $d(35), 'application_deadline' => $d(20), 'slots' => 1,
            ], ['Revit', 'AutoCAD', 'SketchUp', 'Renderizado', 'Diseño arquitectónico']],

            'salud_comunitaria' => ['Clínica Vida Plena', 'patricia.rivas@vidaplena.demo', $social, OfferStatus::PUBLISHED, [
                'title' => 'Servicio social: promoción de la salud comunitaria',
                'description' => "Jornadas de salud en comunidades de Soyapango: toma de signos vitales, charlas preventivas y seguimiento de pacientes crónicos.\n\nSe proporciona transporte desde la clínica.",
                'modality' => 'presencial', 'department' => 'San Salvador', 'municipality' => 'San Salvador Este',
                'hours_per_week' => 12, 'total_hours' => 500, 'tracking_type' => Offer::TRACKING_TIME_LOG, 'start_date' => $d(15), 'end_date' => $d(15 + 270),
                'application_deadline' => $d(10), 'slots' => 4,
            ], ['Promoción de la salud', 'Atención primaria', 'Signos vitales', 'Comunicación efectiva']],

            'biomedico' => ['Clínica Vida Plena', 'patricia.rivas@vidaplena.demo', $intern, OfferStatus::PUBLISHED, [
                'title' => 'Práctica en mantenimiento de equipo biomédico',
                'description' => 'Mantenimiento preventivo y correctivo de equipo médico, inventario técnico y apoyo en capacitaciones al personal.',
                'modality' => 'presencial', 'department' => 'San Salvador', 'municipality' => 'San Salvador Centro',
                'salary' => 180, 'hours_per_week' => 24, 'total_hours' => 400, 'start_date' => $d(30), 'end_date' => $d(30 + 120),
                'application_deadline' => $d(16), 'slots' => 1,
            ], ['Equipo biomédico', 'Mantenimiento de equipo médico', 'Circuitos electrónicos']],

            'tutorias' => ['Fundación Educa Futuro', 'mauricio.cruz@educafuturo.demo', $social, OfferStatus::PUBLISHED, [
                'title' => 'Servicio social: tutorías de matemáticas y computación',
                'description' => "Refuerzo escolar para estudiantes de tercer ciclo y bachillerato en centros escolares de Santa Ana. Los sábados por la mañana.\n\nNo se requiere experiencia docente: damos una inducción al inicio.",
                'modality' => 'hibrido', 'department' => 'Santa Ana', 'municipality' => 'Santa Ana Centro',
                'hours_per_week' => 8, 'total_hours' => 300, 'tracking_type' => Offer::TRACKING_TIME_LOG, 'start_date' => $d(18), 'end_date' => $d(18 + 260),
                'application_deadline' => $d(6), 'slots' => 5,
            ], ['Comunicación efectiva', 'Trabajo en equipo', 'Excel', 'Orientación y consejería']],

            'material' => ['Fundación Educa Futuro', 'lucia.portillo@educafuturo.demo', $social, OfferStatus::PUBLISHED, [
                'title' => 'Servicio social: diseño de material educativo',
                'description' => 'Diseño de guías, infografías y publicaciones para redes sociales de nuestros programas educativos.',
                'modality' => 'remoto', 'hours_per_week' => 6, 'total_hours' => 250, 'tracking_type' => Offer::TRACKING_DELIVERABLES,
                'start_date' => $d(14), 'end_date' => $d(14 + 280), 'application_deadline' => $d(9), 'slots' => 2,
            ], ['Canva', 'Illustrator', 'Identidad visual', 'Redes sociales']],

            'comunicacion' => ['Fundación Educa Futuro', 'mauricio.cruz@educafuturo.demo', $intern, OfferStatus::PUBLISHED, [
                'title' => 'Práctica en comunicación institucional',
                'description' => 'Apoyo en redacción de notas, manejo de redes sociales y cobertura fotográfica de eventos de la fundación.',
                'modality' => 'hibrido', 'department' => 'San Salvador', 'municipality' => 'San Salvador Centro',
                'salary' => 150, 'hours_per_week' => 20, 'total_hours' => 320, 'start_date' => $d(28), 'end_date' => $d(28 + 112),
                'application_deadline' => $d(15), 'slots' => 1,
            ], ['Redacción periodística', 'Redes sociales', 'Fotografía', 'Canva']],
        ];

        $statusIds = fn (string $name) => OfferStatus::idOf($name);
        $published = 0;

        foreach ($data as $key => [$companyName, $creator, $typeId, $status, $fields, $tags]) {
            $isDraft = $status === OfferStatus::DRAFT;
            // Fechas de publicación escalonadas para que "Publicada hace…" varíe.
            $publishedAt = $isDraft ? null : now()->subDays(2 + ($published++ * 2) % 12)->setTime(9, 30);

            $offer = Offer::create([
                ...$fields,
                'company_id' => Company::where('name', $companyName)->latest('id')->value('id'),
                'created_by' => $this->users[$creator]->id,
                'offer_type_id' => $typeId,
                'offer_status_id' => $statusIds($status),
                'published_at' => $publishedAt,
                'closed_at' => $status === OfferStatus::CLOSED ? now()->subDay() : null,
            ]);
            $offer->tags()->sync($this->tagIds($tags));
            $offer->forceFill(['created_at' => $publishedAt ?? now()->subDay()])->save();
            $this->offers[$key] = $offer;
        }
    }

    // ── Postulaciones ────────────────────────────────────────────

    private function applications(): void
    {
        $interviewAt = fn (int $days, int $hour) => now('America/El_Salvador')->addDays($days)->setTime($hour, 0)->utc();
        $virtual = fn (int $days, int $hour, string $url, ?string $notes = null) => [
            'modality' => 'virtual', 'scheduled_at' => $interviewAt($days, $hour), 'meeting_url' => $url, 'notes' => $notes,
        ];

        // Extras opcionales: 'interviews' => [[datos, creador]] y 'notes' => [[autor, apunte, estrellas]].

        // [oferta, estudiante, estado, hace cuántos días postuló, extras]
        $data = [
            // NovaTech · Desarrollador Web Junior: el embudo completo para la demo de la empresa.
            ['web_junior', 'sofia.ramirez@ues.demo', ApplicationState::INTERVIEW, 6, [
                'cover_letter' => 'Hola, me encanta el desarrollo web y he trabajado con React y Laravel en proyectos de la universidad. Me gustaría aportar y aprender con su equipo.',
                'decided_by' => 'gabriela.flores@novatech.demo',
                // Chat: [autor, texto, hace cuántas horas]. La última respuesta de Sofía queda sin leer.
                'messages' => [
                    ['gabriela.flores@novatech.demo', 'Hola, Sofía. Gracias por tu tiempo en la entrevista. ¿Podrías venir a nuestras oficinas para conocer al jefe del área?', 30],
                    ['sofia.ramirez@ues.demo', '¡Hola! Claro que sí, con mucho gusto.', 28],
                    ['gabriela.flores@novatech.demo', 'Perfecto, ya te agendé la entrevista presencial. Trae tu DUI para registrarte en la recepción.', 27],
                    ['sofia.ramirez@ues.demo', 'Muchas gracias. ¿Hay parqueo para visitantes en el edificio?', 2],
                ],
                // Ya pasó la de RR. HH. y tiene otra, presencial, con el jefe del área.
                'interviews' => [
                    [$virtual(-3, 10, 'https://meet.google.com/abc-defg-hij', 'Ten a mano tu portafolio o repositorio de GitHub. La entrevista dura unos 30 minutos.'), 'gabriela.flores@novatech.demo'],
                    [[
                        'modality' => 'presencial', 'scheduled_at' => $interviewAt(2, 10),
                        'location' => 'Oficinas de NovaTech, Torre Futura nivel 8, Colonia Escalón, San Salvador',
                        'notes' => 'Pregunta por Carlos Méndez en recepción. Trae tu DUI.',
                    ], 'carlos.mendez@novatech.demo'],
                ],
                'notes' => [
                    ['gabriela.flores@novatech.demo', 'Buena comunicación y muy puntual. Mostró un proyecto en React con Laravel bien organizado; le falta experiencia con pruebas automatizadas.', 4],
                    ['carlos.mendez@novatech.demo', 'Revisé su GitHub antes de la segunda entrevista: commits constantes y buen manejo de ramas. Preguntarle por despliegues.', null],
                ],
            ]],
            ['web_junior', 'valeria.campos@uca.demo', ApplicationState::REVIEWING, 4, [
                'cover_letter' => 'Tengo experiencia con React y TypeScript en mi práctica anterior y busco mi primer empleo formal.',
            ]],
            ['web_junior', 'kevin.martinez@utec.demo', ApplicationState::PENDING, 1, [
                'cover_letter' => 'Trabajo con Laravel desde hace un año en proyectos personales. ¡Gracias por la oportunidad!',
            ]],
            ['web_junior', 'fernando.pineda@esen.demo', ApplicationState::PENDING, 0, []],
            ['web_junior', 'diego.hernandez@udb.demo', ApplicationState::REJECTED, 7, [
                'rejection_reason' => 'Buscamos a alguien con más experiencia en React. Te animamos a postular a nuestras próximas ofertas.',
                'decided_by' => 'carlos.mendez@novatech.demo',
            ]],
            ['web_junior', 'laura.mejia@utec.demo', ApplicationState::WITHDRAWN, 5, []],

            // NovaTech · Soporte técnico y servicio social.
            ['soporte', 'diego.hernandez@udb.demo', ApplicationState::PENDING, 2, [
                'cover_letter' => 'Tengo experiencia dando soporte en el laboratorio de computación de mi universidad.',
            ]],
            ['soporte', 'kevin.martinez@utec.demo', ApplicationState::IN_PROCESS, 3, [
                'decided_by' => 'gabriela.flores@novatech.demo',
                // Su entrevista fue ayer y nadie ha decidido: aparece "En proceso".
                'interviews' => [[$virtual(-1, 14, 'https://meet.google.com/xyz-uvwt-qrs'), 'gabriela.flores@novatech.demo']],
                'notes' => [
                    ['gabriela.flores@novatech.demo', 'Resolvió bien los casos prácticos de soporte (impresora en red, cuenta bloqueada). Disponible por las tardes.', 5],
                ],
            ]],
            ['digitalizacion', 'sofia.ramirez@ues.demo', ApplicationState::REVIEWING, 3, []],
            ['digitalizacion', 'mariana.chavez@ues.demo', ApplicationState::PENDING, 1, []],

            // NovaTech · QA Tester: cerrada con su único cupo ocupado.
            ['qa', 'diego.hernandez@udb.demo', ApplicationState::SELECTED, 12, [
                'cover_letter' => 'He automatizado pruebas con Selenium en mis proyectos de clase.',
                'decided_by' => 'gabriela.flores@novatech.demo',
            ]],
            ['qa', 'fernando.pineda@esen.demo', ApplicationState::REVIEWING, 11, []],

            // Otras empresas.
            ['obras', 'andrea.lopez@ues.demo', ApplicationState::INTERVIEW, 5, [
                'interviews' => [[$virtual(1, 9, 'https://meet.google.com/obr-asup-crv'), 'ernesto.villalta@constructoracuscatlan.demo']],
                'decided_by' => 'ernesto.villalta@constructoracuscatlan.demo',
            ]],
            ['obras', 'jose.guevara@ujmd.demo', ApplicationState::PENDING, 2, []],
            ['diseno_arq', 'jose.guevara@ujmd.demo', ApplicationState::REVIEWING, 4, [
                'cover_letter' => 'Adjunto en mi perfil mis renders del último ciclo. Manejo Revit y SketchUp.',
            ]],
            ['salud_comunitaria', 'camila.reyes@uees.demo', ApplicationState::SELECTED, 8, [
                'decided_by' => 'patricia.rivas@vidaplena.demo',
            ]],
            ['salud_comunitaria', 'sofia.ramirez@ues.demo', ApplicationState::REJECTED, 9, [
                'rejection_reason' => 'Este proyecto requiere estudiantes de carreras de salud. ¡Gracias por tu interés!',
                'decided_by' => 'patricia.rivas@vidaplena.demo',
            ]],
            ['biomedico', 'daniel.orellana@udb.demo', ApplicationState::REVIEWING, 3, []],
            ['tutorias', 'mariana.chavez@ues.demo', ApplicationState::INTERVIEW, 4, [
                'interviews' => [[$virtual(4, 11, 'https://meet.google.com/tut-orias-sa'), 'lucia.portillo@educafuturo.demo']],
                'decided_by' => 'lucia.portillo@educafuturo.demo',
            ]],
            ['tutorias', 'sofia.ramirez@ues.demo', ApplicationState::PENDING, 1, []],
            ['material', 'laura.mejia@utec.demo', ApplicationState::SELECTED, 6, [
                'decided_by' => 'lucia.portillo@educafuturo.demo',
            ]],
            ['comunicacion', 'laura.mejia@utec.demo', ApplicationState::PENDING, 2, []],
        ];

        foreach ($data as [$offerKey, $email, $state, $daysAgo, $extra]) {
            $appliedAt = now()->subDays($daysAgo)->subHours(($daysAgo * 3) % 7 + 1);
            $decider = isset($extra['decided_by']) ? $this->users[$extra['decided_by']]->id : null;
            $interviews = $extra['interviews'] ?? [];
            $notes = $extra['notes'] ?? [];
            $messages = $extra['messages'] ?? [];
            unset($extra['decided_by'], $extra['interviews'], $extra['notes'], $extra['messages']);
            $decided = in_array($state, [ApplicationState::SELECTED, ApplicationState::REJECTED, ...Application::INTERVIEW_STAGE], true);

            $application = Application::create([
                ...$extra,
                'offer_id' => $this->offers[$offerKey]->id,
                'student_profile_id' => $this->profile($email)->id,
                'application_state_id' => ApplicationState::idOf($state),
                'decided_by' => $decider,
                'decided_at' => $decided ? $appliedAt->copy()->addDay() : null,
                'withdrawn_at' => $state === ApplicationState::WITHDRAWN ? $appliedAt->copy()->addDays(2) : null,
            ]);
            $application->forceFill(['created_at' => $appliedAt, 'updated_at' => $appliedAt])->save();

            foreach ($interviews as [$interview, $creator]) {
                $application->interviews()->create([...$interview, 'created_by' => $this->users[$creator]->id]);
            }
            foreach ($notes as [$author, $body, $rating]) {
                CandidateNote::create([
                    'company_id' => $this->offers[$offerKey]->company_id,
                    'student_profile_id' => $application->student_profile_id,
                    'application_id' => $application->id,
                    'author_id' => $this->users[$author]->id,
                    'body' => $body,
                    'rating' => $rating,
                ]);
            }
            if ($messages) {
                $this->conversation($application, $messages);
            }
        }
    }

    private function conversation(Application $application, array $messages): void
    {
        $conversation = Conversation::create(['application_id' => $application->id]);
        foreach ($messages as [$email, $body, $hoursAgo]) {
            $sender = $this->users[$email];
            $message = $conversation->messages()->make([
                'sender_id' => $sender->id,
                'from_company' => $sender->id !== $application->studentProfile->user_id,
                'body' => $body,
            ]);
            $message->created_at = now()->subHours($hoursAgo);
            $message->save();
            // Quien escribe ya leyó lo anterior.
            $conversation->reads()->updateOrCreate(['user_id' => $sender->id], ['last_read_message_id' => $message->id]);
        }
        $conversation->update(['last_message_at' => $message->created_at]);
    }

    // ── Ayudantes ────────────────────────────────────────────────

    private function user(string $role, string $email, string $first, string $surname): User
    {
        $user = User::create([
            'role_id' => UserRole::where('name', $role)->value('id'),
            'first_name' => $first,
            'first_surname' => $surname,
            'email' => $email,
            'password' => $this->password,
            'is_active' => true,
        ]);
        $user->forceFill(['created_at' => now()->subDays(30 - count($this->users))])->save();

        return $this->users[$email] = $user;
    }

    private function profile(string $email): StudentProfile
    {
        return $this->users[$email]->studentProfile;
    }

    /** Ids de las habilidades por nombre; avisa si alguna no está en el catálogo. */
    private function tagIds(array $names): array
    {
        $ids = Tag::whereIn('name', $names)->pluck('id')->all();
        if (count($ids) !== count($names)) {
            $this->command?->warn('Habilidades no encontradas: '.implode(', ', array_diff($names, Tag::whereIn('name', $names)->pluck('name')->all())));
        }

        return $ids;
    }
}
