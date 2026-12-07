<?php

namespace App\Http\Controllers\Api;

use App\Exports\SecretaryHistoryExport;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class HistoryExportController extends Controller
{
    public function __invoke(Request $request): BinaryFileResponse
    {
        $user = $request->user();
        abort_unless($user->isSecretary(), 403);

        $validated = $request->validate([
            'filter' => 'sometimes|in:all,terlambat,kosong',
        ]);
        $classIds = $user->classes()->pluck('classes.id')->map(fn ($id) => (int) $id)->all();
        $filter = $validated['filter'] ?? 'all';

        return Excel::download(
            new SecretaryHistoryExport($classIds, $filter),
            "riwayat-absensi-{$filter}.xlsx"
        );
    }
}
