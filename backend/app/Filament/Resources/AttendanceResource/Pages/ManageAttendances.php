<?php

namespace App\Filament\Resources\AttendanceResource\Pages;

use App\Filament\Resources\AttendanceResource;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Schedule;
use Carbon\Carbon;
use Filament\Actions;
use Filament\Resources\Pages\ManageRecords;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class ManageAttendances extends ManageRecords
{
    protected static string $resource = AttendanceResource::class;

    protected function getHeaderActions(): array
    {
        return [
            Actions\CreateAction::make()
                ->label('Catat Absensi Manual')
                ->mutateFormDataUsing(function (array $data): array {
                    $dayOfWeek = Carbon::parse($data['date'])->dayOfWeekIso;
                    $scheduleIds = Schedule::query()
                        ->where('class_id', $data['class_id'])
                        ->where('day_of_week', $dayOfWeek)
                        ->where('period_id', $data['period_id'])
                        ->pluck('id');

                    $alreadyRecorded = Attendance::query()
                        ->whereDate('date', $data['date'])
                        ->where(function ($query) use ($data, $scheduleIds) {
                            $query->whereNull('schedule_id')
                                ->where('class_id', $data['class_id'])
                                ->where('period_id', $data['period_id']);

                            if ($scheduleIds->isNotEmpty()) {
                                $query->orWhereIn('schedule_id', $scheduleIds);
                            }
                        })
                        ->exists();

                    if ($alreadyRecorded) {
                        throw ValidationException::withMessages([
                            'period_id' => ['Absensi untuk kelas dan jam pelajaran ini pada tanggal tersebut sudah tercatat.'],
                        ]);
                    }

                    $data['recorded_by'] = Auth::id();
                    return $data;
                })
                ->after(function ($record) {
                    AuditLog::log(
                        actor: Auth::user(),
                        action: 'insert',
                        tableName: 'attendances',
                        recordId: $record->id,
                        detail: $record->toArray()
                    );
                }),
        ];
    }
}

