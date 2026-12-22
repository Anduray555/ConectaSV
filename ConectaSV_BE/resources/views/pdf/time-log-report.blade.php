{{-- Reporte mensual de la bitácora de servicio social (TimeLogBook::report). Lo genera dompdf:
     CSS simple (tablas, sin flex ni grid) y fuente DejaVu Sans para las tildes. --}}
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Bitácora de servicio social · {{ $monthLabel }}</title>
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
    .registros td { padding: 5px 6px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
    .registros tr:nth-child(even) td { background: #fafbff; }
    .num { text-align: right; white-space: nowrap; }
    .fecha { white-space: nowrap; width: 62px; }
    .totales td { padding: 5px 6px; font-weight: bold; }
    .totales .et { text-align: right; }
    .firmas { margin-top: 60px; }
    .firmas td { width: 50%; text-align: center; padding: 0 24px; vertical-align: top; }
    .linea { border-top: 1px solid #374151; padding-top: 4px; }
    .pie { position: fixed; bottom: -14px; left: 0; right: 0; color: #9ca3af; font-size: 8.5px; text-align: center; }
</style>
</head>
<body>
    <div class="marca">ConectaSV</div>
    <h1>Reporte mensual de servicio social</h1>
    <p class="sub">Bitácora de actividades · {{ ucfirst($monthLabel) }}</p>

    <table class="datos">
        <tr><td class="et">Estudiante</td><td>{{ $student->user->fullName() }}</td><td class="et">Carné</td><td>{{ $student->student_code }}</td></tr>
        <tr><td class="et">Universidad</td><td>{{ $student->university->name }}</td><td class="et">Carrera</td><td>{{ $student->career->name }}</td></tr>
        <tr><td class="et">Institución</td><td>{{ $offer->company->name }}</td><td class="et">Proyecto</td><td>{{ $offer->title }}</td></tr>
        <tr>
            <td class="et">Periodo del servicio</td>
            <td>{{ $offer->start_date?->format('d/m/Y') }}@if ($offer->end_date) al {{ $offer->end_date->format('d/m/Y') }}@endif</td>
            <td class="et">Horas a cumplir</td><td>{{ $offer->total_hours }} h</td>
        </tr>
    </table>

    <h2>Actividades del mes</h2>
    <table class="registros">
        <thead>
            <tr><th class="fecha">Fecha</th><th>Actividad</th><th class="num">Horas</th><th>Validado por</th></tr>
        </thead>
        <tbody>
            @foreach ($logs as $log)
                <tr>
                    <td class="fecha">{{ $log->work_date->format('d/m/Y') }}</td>
                    <td>{{ $log->activity }}</td>
                    <td class="num">{{ rtrim(rtrim(number_format($log->hours, 1), '0'), '.') }}</td>
                    <td>{{ $log->reviewer?->fullName() ?? '—' }}@if ($log->reviewed_at)<br><span style="color:#6b7280">{{ $log->reviewed_at->format('d/m/Y') }}</span>@endif</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="totales" style="margin-top: 6px;">
        <tr><td class="et">Horas del mes:</td><td class="num" style="width: 90px;">{{ rtrim(rtrim(number_format($monthHours, 1), '0'), '.') }} h</td></tr>
        <tr><td class="et">Acumulado validado al cierre del mes:</td><td class="num">{{ rtrim(rtrim(number_format($accumulated, 1), '0'), '.') }} de {{ $offer->total_hours }} h</td></tr>
    </table>

    <table class="firmas">
        <tr>
            <td><div class="linea">Firma y sello de la institución</div></td>
            <td><div class="linea">Firma del estudiante</div></td>
        </tr>
    </table>

    <div class="pie">Generado por ConectaSV el {{ $generatedAt }}. Todas las actividades de este reporte fueron validadas por la institución en la plataforma.</div>
</body>
</html>
