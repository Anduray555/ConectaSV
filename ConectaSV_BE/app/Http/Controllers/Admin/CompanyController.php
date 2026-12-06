<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListCompaniesRequest;
use App\Http\Requests\Admin\ReviewCompanyRequest;
use App\Http\Resources\AdminCompanyResource;
use App\Models\Company;
use App\Notifications\CompanyReviewedNotification;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Throwable;

/**
 * Revisión de empresas desde el panel admin (auth:sanctum + role:admin).
 * Una empresa nueva queda "pending" hasta que un admin la aprueba o la rechaza.
 */
class CompanyController extends Controller
{
    /** GET /api/admin/companies — lista paginada, filtrable por estado y nombre. */
    public function index(ListCompaniesRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();

        $companies = Company::query()
            ->with(['sector', 'owner.user'])
            ->withCount('members')
            ->when($filters['status'] ?? null, fn (Builder $q, string $status) => $q->where('status', $status))
            ->when(trim($filters['search'] ?? ''), fn (Builder $q, string $search) => $q->whereRaw('LOWER(name) LIKE ?', ['%'.mb_strtolower($search).'%']))
            ->latest()
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 15);

        return AdminCompanyResource::collection($companies);
    }

    /** PATCH /api/admin/companies/{company}/review — aprueba o rechaza y avisa al owner. */
    public function review(ReviewCompanyRequest $request, Company $company): JsonResponse
    {
        $approved = $request->validated('decision') === Company::APPROVED;

        $company->update([
            'status' => $request->validated('decision'),
            'reviewed_at' => now(),
            'reviewed_by' => $request->user()->id,
            'rejection_reason' => $approved ? null : $request->validated('reason'),
        ]);

        $owner = $company->owner?->user;
        $emailSent = false;

        if ($owner) {
            try {
                $owner->notify(new CompanyReviewedNotification($company));
                $emailSent = true;
            } catch (Throwable $e) {
                // Si el servidor de correo falla, la revisión igual queda guardada.
                report($e);
            }
        }

        return response()->json([
            'data' => new AdminCompanyResource($company->load(['sector', 'owner.user'])->loadCount('members')),
            'email_sent' => $emailSent,
        ]);
    }
}
