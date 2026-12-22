{{-- Reporte de una tarea terminada (DeliveryBook::report). Mismo estilo que time-log-report: dompdf,
     tablas sin flex ni grid y DejaVu Sans para las tildes. --}}
@php($h = fn ($n) => rtrim(rtrim(number_format($n, 1, '.', ''), '0'), '.'))
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Reporte de entregable · {{ $task->name }}</title>
<style>
    @page { margin: 32px 40px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 10.5px; color: #1f2937; }
    .marca { color: #1a5bfa; font-weight: bold; font-size: 13px; }
    h1 { font-size: 17px; margin: 4px 0 2px; }
    .sub { color: #6b7280; margin: 0 0 14px; }
    table { width: 100%; border-collapse: collapse; }
    .datos td { padding: 4px 6px; border: 1px solid #e5e7eb; vertical-align: top; }
    .datos .et { width: 22%; background: #f3f6ff; font-weight: bold; color: #374151; }
    h2 { font-size: 12px; margin: 18px 0 6px; color: #111827; }
    .registros th { background: #1a5bfa; color: #fff; text-align: left; padding: 5px 6px; font-size: 10px; }
    .registros td { padding: 5px 6px; border-bottom: 1px solid #e5e7eb; vertical-align: top; word-wrap: break-word; }
    .firmas { margin-top: 60px; }
    .firmas td { width: 50%; text-align: center; padding: 0 24px; vertical-align: top; }
    .linea { border-top: 1px solid #374151; padding-top: 4px; }
    .pie { position: fixed; bottom: -14px; left: 0; right: 0; color: #9ca3af; font-size: 8.5px; text-align: center; }
</style>
</head>
<body>
    <div class="marca">ConectaSV</div>
    <h1>Reporte de entregable de servicio social</h1>
    <p class="sub">{{ $task->name }}</p>

    <table class="datos">
        <tr><td class="et">Estudiante</td><td>{{ $student->user->fullName() }}</td><td class="et">Carné</td><td>{{ $student->student_code }}</td></tr>
        <tr><td class="et">Universidad</td><td>{{ $student->university->name }}</td><td class="et">Carrera</td><td>{{ $student->career->name }}</td></tr>
        <tr><td class="et">Institución</td><td>{{ $offer->company->name }}</td><td class="et">Proyecto</td><td>{{ $offer->title }}</td></tr>
    </table>

    <h2>Tarea</h2>
    <table class="datos">
        <tr><td class="et">Plazo</td><td>{{ $task->start_date->format('d/m/Y') }} al {{ $task->end_date->format('d/m/Y') }}</td><td class="et">Horas equivalentes</td><td>{{ $h($task->hours) }} h</td></tr>
        <tr><td class="et">Terminada</td><td>{{ $accepted->reviewed_at?->copy()->setTimezone($timezone)->format('d/m/Y') }}</td><td class="et">Validada por</td><td>{{ $accepted->reviewer?->fullName() ?? '—' }}</td></tr>
        @if ($task->description)
            <tr><td class="et">Descripción</td><td colspan="3">{!! nl2br(e($task->description)) !!}</td></tr>
        @endif
        <tr><td class="et">Horas acumuladas</td><td colspan="3">{{ $h($accumulated) }} de {{ $offer->total_hours }} h</td></tr>
    </table>

    <h2>Entregas</h2>
    <table class="registros">
        <thead><tr><th>Versión</th><th>Fecha</th><th>Entrega</th><th>Resultado</th></tr></thead>
        <tbody>
            @foreach ($submissions as $s)
                <tr>
                    <td>{{ $s->version }}</td>
                    <td>{{ $s->created_at->copy()->setTimezone($timezone)->format('d/m/Y') }}@if ($s->isLate($task))<br>(tardía)@endif</td>
                    <td>
                        @if ($s->file_name){{ $s->file_name }}<br>@endif
                        @if ($s->link){{ $s->link }}<br>@endif
                        {{ $s->comment }}
                    </td>
                    <td>{{ $s->status === 'accepted' ? 'Terminada' : 'Devuelta' }}@if ($s->return_comment): {{ $s->return_comment }}@endif</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="firmas">
        <tr>
            <td><div class="linea">Firma y sello de la institución</div></td>
            <td><div class="linea">Firma del estudiante</div></td>
        </tr>
    </table>

    <div class="pie">Generado por ConectaSV el {{ $generatedAt }}. La institución validó esta tarea en la plataforma.</div>
</body>
</html>
