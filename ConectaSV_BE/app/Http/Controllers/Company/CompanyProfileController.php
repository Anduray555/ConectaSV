<?php

namespace App\Http\Controllers\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\Company\UpdateCompanyProfileRequest;
use App\Http\Resources\UserResource;
use App\Support\AuthSession;

/**
 * PUT /api/company/profile — edita los datos de la empresa de quien hace la petición.
 * Lo puede hacer el owner o cualquier miembro cuyo rol tenga "Editar datos y logo"
 * (middleware company.can:company.edit). Responde el usuario actualizado, con su empresa.
 */
class CompanyProfileController extends Controller
{
    public function update(UpdateCompanyProfileRequest $request): UserResource
    {
        $request->user()->companyMember->company->update($request->companyData());

        return new UserResource(AuthSession::loadProfile($request->user()->fresh()));
    }
}
