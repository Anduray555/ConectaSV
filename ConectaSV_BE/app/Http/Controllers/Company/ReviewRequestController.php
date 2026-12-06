<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\Company\RequestReviewRequest;
use App\Http\Resources\UserResource;
use App\Models\Company;
use App\Support\AuthSession;
use Illuminate\Http\JsonResponse;

/**
 * POST /api/company/review-request (auth:sanctum + role:company + company.owner).
 * Una empresa rechazada corrige sus datos y vuelve a quedar pendiente de revisión.
 * El motivo del rechazo anterior se conserva para que el admin sepa qué revisar;
 * se borra cuando la aprueban.
 */
class ReviewRequestController extends Controller
{
    public function __invoke(RequestReviewRequest $request): JsonResponse
    {
        $company = $request->user()->companyMember->company;

        if ($company->status !== Company::REJECTED) {
            return response()->json([
                'message' => 'Solo una empresa rechazada puede solicitar una nueva revisión.',
            ], 422);
        }

        $data = $request->validated();

        $company->update([
            'name' => $data['company_name'],
            'sector_id' => $data['sector_id'],
            'web_site' => $data['web_site'] ?? null,
            'contact_number' => $data['contact_number'],
            'status' => Company::PENDING,
        ]);

        return response()->json([
            'user' => new UserResource(AuthSession::loadProfile($request->user()->fresh())),
        ]);
    }
}
