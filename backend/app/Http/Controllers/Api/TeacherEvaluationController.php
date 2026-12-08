<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Holiday;
use App\Models\Period;
use App\Models\Schedule;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeacherEvaluation;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TeacherEvaluationController extends Controller
{
    public function today(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isSecretary(), 403);

        $now = Carbon::now(config('app.timezone'));
        $today = $now->toDateString();
        $classIds = $user->classes()->pluck('classes.id');
        $holiday = Holiday::whereDate('date', $today)->first();

        $schedules = Schedule::query()
            ->whereIn('class_id', $classIds)
            ->where('day_of_week', $now->dayOfWeekIso)
            ->with([
                'schoolClass:id,name',
                'period:id,label,start_time,end_time',
                'subject:id,name',
                'teacher:id,name',
            ])
            ->get()
            ->sortBy(fn (Schedule $schedule) => $schedule->period->start_time)
            ->values();

        $evaluations = TeacherEvaluation::query()
            ->with(['schoolClass:id,name', 'period:id,label,start_time,end_time', 'periodEnd:id,label,start_time,end_time', 'subject:id,name', 'teacher:id,name'])
            ->whereIn('class_id', $classIds)
            ->whereDate('date', $today)
            ->where('recorded_by', $user->id)
            ->get()
            ->keyBy(fn (TeacherEvaluation $evaluation) => "{$evaluation->class_id}:{$evaluation->period_id}");

        $reportedAbsences = Attendance::query()
            ->reportedAbsences()
            ->whereDate('date', $today)
            ->where(function ($query) use ($classIds) {
                $query->whereIn('class_id', $classIds)
                    ->orWhereHas('schedule', fn ($scheduleQuery) => $scheduleQuery->whereIn('class_id', $classIds));
            })
            ->with([
                'schedule.schoolClass:id,name,major',
                'schedule.period:id,label,start_time,end_time',
                'schedule.subject:id,name',
                'schedule.teacher:id,name',
                'schoolClass:id,name,major',
                'period:id,label,start_time,end_time',
                'subject:id,name',
                'teacher:id,name',
            ])
            ->get()
            ->keyBy(fn (Attendance $attendance) => sprintf(
                '%s:%s',
                $attendance->schedule?->class_id ?? $attendance->class_id,
                $attendance->schedule?->period_id ?? $attendance->period_id,
            ));

        $ratingLabels = collect(TeacherEvaluation::RATINGS)->pluck('label', 'value');
        $scheduledSlots = $schedules->map(fn (Schedule $schedule) => "{$schedule->class_id}:{$schedule->period_id}");
        $scheduledData = $this->scheduleBlocks($schedules)->map(function (array $block) use ($now, $holiday, $today, $evaluations, $ratingLabels, $reportedAbsences) {
            /** @var Schedule $schedule */
            $schedule = $block['first'];
            /** @var Schedule $lastSchedule */
            $lastSchedule = $block['last'];
            $periodIds = $block['period_ids'];
            $slotKeys = $periodIds->map(fn (int $periodId) => "{$schedule->class_id}:{$periodId}");
            $evaluation = $slotKeys
                ->map(fn (string $slotKey) => $evaluations->get($slotKey))
                ->filter()
                ->first();
            $reportedAbsence = $slotKeys
                ->map(fn (string $slotKey) => $reportedAbsences->get($slotKey))
                ->filter()
                ->first();
            $start = Carbon::parse($today . ' ' . $schedule->period->start_time, config('app.timezone'));
            $end = Carbon::parse($today . ' ' . $lastSchedule->period->end_time, config('app.timezone'));
            $effectiveEvaluation = $reportedAbsence ? null : $evaluation;
            $evaluationPeriod = $effectiveEvaluation?->period;
            $evaluationPeriodEnd = $effectiveEvaluation?->periodEnd ?? $evaluationPeriod;
            $schoolClass = $reportedAbsence?->schoolClass ?? $effectiveEvaluation?->schoolClass ?? $schedule->schoolClass;
            $subject = $reportedAbsence?->subject ?? $effectiveEvaluation?->subject ?? $schedule->subject;
            $teacher = $reportedAbsence?->teacher ?? $effectiveEvaluation?->teacher ?? $schedule->teacher;
            $entryPeriodIds = $evaluationPeriod && $evaluationPeriodEnd
                ? $this->periodIdsBetween($evaluationPeriod, $evaluationPeriodEnd)
                : $periodIds;

            return [
                'schedule_id' => $schedule->id,
                'evaluation_id' => $effectiveEvaluation?->id,
                'class_id' => $schedule->class_id,
                'period_id' => $effectiveEvaluation?->period_id ?? $schedule->period_id,
                'period_end_id' => $effectiveEvaluation?->period_end_id ?? $lastSchedule->period_id,
                'period_ids' => $entryPeriodIds->all(),
                'subject_id' => $reportedAbsence?->subject_id ?? $effectiveEvaluation?->subject_id ?? $schedule->subject_id,
                'teacher_id' => $reportedAbsence?->teacher_id ?? $effectiveEvaluation?->teacher_id ?? $schedule->teacher_id,
                'class' => $schoolClass?->name ?? '',
                'period' => $effectiveEvaluation
                    ? $effectiveEvaluation->periodRangeLabel()
                    : $this->periodRangeLabel($schedule->period, $lastSchedule->period),
                'start' => substr(($evaluationPeriod ?? $schedule->period)->start_time, 0, 5),
                'end' => substr(($evaluationPeriodEnd ?? $lastSchedule->period)->end_time, 0, 5),
                'subject' => $subject?->name ?? '',
                'teacher' => $teacher?->name ?? '',
                'rating' => $reportedAbsence ? null : $effectiveEvaluation?->rating,
                'rating_label' => $reportedAbsence
                    ? 'Tidak dinilai'
                    : ($effectiveEvaluation?->rating === null
                    ? ($effectiveEvaluation?->teacher_present === false ? 'Tidak dinilai' : null)
                    : ($ratingLabels[$effectiveEvaluation->rating] ?? $effectiveEvaluation->rating)),
                'teacher_present' => $reportedAbsence ? false : $effectiveEvaluation?->teacher_present,
                'note' => $reportedAbsence?->note ?? $effectiveEvaluation?->note,
                'attendance_locked' => (bool) $reportedAbsence,
                'attendance_status' => $reportedAbsence?->status,
                'attendance_status_label' => $reportedAbsence?->status_label,
                'created_at' => $effectiveEvaluation?->created_at?->toIso8601String(),
                'can_rate' => !$holiday && !$reportedAbsence && $now->betweenIncluded($start, $end),
                'is_upcoming' => $now->lt($start),
                'is_expired' => $now->gt($end),
            ];
        });

        $manualAttendanceData = $reportedAbsences
            ->reject(fn (Attendance $attendance) => $scheduledSlots->contains(sprintf(
                '%s:%s',
                $attendance->schedule?->class_id ?? $attendance->class_id,
                $attendance->schedule?->period_id ?? $attendance->period_id,
            )))
            ->map(function (Attendance $attendance) use ($evaluations) {
                $classId = $attendance->schedule?->class_id ?? $attendance->class_id;
                $periodId = $attendance->schedule?->period_id ?? $attendance->period_id;
                $key = "{$classId}:{$periodId}";
                $period = $attendance->schedule?->period ?? $attendance->period;

                return [
                    'schedule_id' => $attendance->schedule_id,
                    'evaluation_id' => $evaluations->get($key)?->id,
                    'class_id' => $classId,
                    'period_id' => $periodId,
                    'period_end_id' => $periodId,
                    'period_ids' => [$periodId],
                    'subject_id' => $attendance->schedule?->subject_id ?? $attendance->subject_id,
                    'teacher_id' => $attendance->schedule?->teacher_id ?? $attendance->teacher_id,
                    'class' => $attendance->schedule?->schoolClass?->name ?? $attendance->schoolClass?->name ?? '',
                    'period' => $period?->label ?? '',
                    'start' => $period ? substr($period->start_time, 0, 5) : '',
                    'end' => $period ? substr($period->end_time, 0, 5) : '',
                    'subject' => $attendance->schedule?->subject?->name ?? $attendance->subject?->name ?? '',
                    'teacher' => $attendance->schedule?->teacher?->name ?? $attendance->teacher?->name ?? '',
                    'rating' => null,
                    'rating_label' => 'Tidak dinilai',
                    'teacher_present' => false,
                    'note' => $attendance->note,
                    'attendance_locked' => true,
                    'attendance_status' => $attendance->status,
                    'attendance_status_label' => $attendance->status_label,
                    'created_at' => $attendance->created_at?->toIso8601String(),
                    'can_rate' => false,
                    'is_upcoming' => false,
                    'is_expired' => true,
                ];
            });

        $manualData = $evaluations
            ->reject(function (TeacherEvaluation $evaluation) use ($scheduledSlots, $reportedAbsences) {
                $key = "{$evaluation->class_id}:{$evaluation->period_id}";

                return $scheduledSlots->contains($key) || $reportedAbsences->has($key);
            })
            ->map(fn (TeacherEvaluation $evaluation) => [
                'schedule_id' => null,
                'evaluation_id' => $evaluation->id,
                'class_id' => $evaluation->class_id,
                'period_id' => $evaluation->period_id,
                'period_end_id' => $evaluation->period_end_id ?? $evaluation->period_id,
                'period_ids' => $this->periodIdsBetween(
                    $evaluation->period,
                    $evaluation->periodEnd ?? $evaluation->period
                )->all(),
                'subject_id' => $evaluation->subject_id,
                'teacher_id' => $evaluation->teacher_id,
                'class' => $evaluation->schoolClass->name,
                'period' => $evaluation->periodRangeLabel(),
                'start' => substr($evaluation->period->start_time, 0, 5),
                'end' => substr(($evaluation->periodEnd ?? $evaluation->period)->end_time, 0, 5),
                'subject' => $evaluation->subject->name,
                'teacher' => $evaluation->teacher->name,
                'rating' => $evaluation->rating,
                'rating_label' => $evaluation->rating === null
                    ? 'Tidak dinilai'
                    : ($ratingLabels[$evaluation->rating] ?? $evaluation->rating),
                'teacher_present' => $evaluation->teacher_present,
                'note' => $evaluation->note,
                'attendance_locked' => false,
                'attendance_status' => null,
                'attendance_status_label' => null,
                'created_at' => $evaluation->created_at?->toIso8601String(),
                'can_rate' => false,
                'is_upcoming' => false,
                'is_expired' => true,
            ]);
        $activePeriod = $holiday ? null : Period::query()
            ->orderBy('start_time')
            ->get()
            ->first(function (Period $period) use ($now, $today) {
                $start = Carbon::parse($today . ' ' . $period->start_time, config('app.timezone'));
                $end = Carbon::parse($today . ' ' . $period->end_time, config('app.timezone'));

                return $now->betweenIncluded($start, $end);
            });

        return response()->json([
            'server_time' => $now->toIso8601String(),
            'date' => $today,
            'active_period_id' => $activePeriod?->id,
            'holiday' => $holiday ? ['name' => $holiday->name, 'date' => $today] : null,
            'ratings' => TeacherEvaluation::RATINGS,
            'data' => $scheduledData->concat($manualAttendanceData)->concat($manualData)->sortBy('start')->values(),
        ]);
    }

    public function history(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isSecretary(), 403);

        $filters = $request->validate([
            'teacher_present' => 'sometimes|boolean',
        ]);
        $classIds = $user->classes()->pluck('classes.id');

        $query = TeacherEvaluation::query()
            ->with([
                'schoolClass:id,name',
                'period:id,label,start_time,end_time',
                'periodEnd:id,label,start_time,end_time',
                'subject:id,name',
                'teacher:id,name',
                'recordedBy:id,name',
            ])
            ->whereIn('class_id', $classIds);

        if (array_key_exists('teacher_present', $filters)) {
            $query->where('teacher_present', $request->boolean('teacher_present'));
        }

        $paginator = $query->orderByDesc('date')
            ->orderByDesc('id')
            ->paginate(30);

        $ratings = collect(TeacherEvaluation::RATINGS)->mapWithKeys(
            fn ($rating) => [$rating['value'] => $rating['label']]
        );

        $items = collect($paginator->items())->map(function (TeacherEvaluation $evaluation) use ($ratings) {
            $periodEnd = $evaluation->periodEnd ?? $evaluation->period;

            return [
                'id' => $evaluation->id,
                'date' => $evaluation->date->toDateString(),
                'type' => 'penilaian',
                'rating' => $evaluation->rating,
                'rating_label' => $evaluation->rating === null
                    ? 'Tidak dinilai'
                    : ($ratings[$evaluation->rating] ?? $evaluation->rating),
                'teacher_present' => $evaluation->teacher_present,
                'note' => $evaluation->note,
                'class' => $evaluation->schoolClass?->name ?? '',
                'period' => $evaluation->periodRangeLabel(),
                'start' => $evaluation->period ? substr($evaluation->period->start_time, 0, 5) : '',
                'end' => $periodEnd ? substr($periodEnd->end_time, 0, 5) : '',
                'subject' => $evaluation->subject?->name ?? '',
                'teacher' => $evaluation->teacher?->name ?? '',
                'recorded_by' => $evaluation->recordedBy?->name ?? '',
            ];
        });

        return response()->json([
            'current_page' => $paginator->currentPage(),
            'data' => $items,
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'last_page' => $paginator->lastPage(),
        ]);
    }

    public function options(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isSecretary(), 403);

        $teachers = Teacher::query()
            ->where('is_active', true)
            ->with('subjects:id')
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (Teacher $teacher) => [
                'id' => $teacher->id,
                'name' => $teacher->name,
                'subject_ids' => $teacher->subjects->pluck('id')->map(fn ($id) => (int) $id)->all(),
            ]);

        return response()->json([
            'classes' => $user->classes()
                ->orderBy('name')
                ->get(['classes.id', 'classes.name', 'classes.major'])
                ->map(function ($schoolClass) {
                    return [
                        'id' => $schoolClass->id,
                        'name' => $schoolClass->name,
                        'major' => $schoolClass->major ?: '',
                    ];
                }),
            'periods' => Period::query()
                ->orderBy('start_time')
                ->get(['id', 'label', 'start_time', 'end_time'])
                ->map(fn (Period $period) => [
                    'id' => $period->id,
                    'label' => $period->label,
                    'start' => substr($period->start_time, 0, 5),
                    'end' => substr($period->end_time, 0, 5),
                ]),
            'subjects' => Subject::query()
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn (Subject $subject) => ['id' => $subject->id, 'name' => $subject->name]),
            'teachers' => $teachers,
            'ratings' => TeacherEvaluation::RATINGS,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isSecretary(), 403);

        $validated = $request->validate([
            'class_id' => 'required|integer|exists:classes,id',
            'period_id' => 'required|integer|exists:periods,id',
            'period_end_id' => 'sometimes|nullable|integer|exists:periods,id',
            'subject_id' => 'required|integer|exists:subjects,id',
            'teacher_id' => 'required|integer|exists:teachers,id',
            'rating' => [
                Rule::requiredIf(fn () => $request->boolean('teacher_present')),
                'nullable',
                Rule::in(array_column(TeacherEvaluation::RATINGS, 'value')),
            ],
            'teacher_present' => 'required|boolean',
            'note' => [
                Rule::requiredIf(fn () => $request->has('teacher_present') && !$request->boolean('teacher_present')),
                'nullable',
                'string',
                'max:500',
            ],
        ], [
            'rating.required' => 'Nilai wajib diisi jika guru hadir.',
            'rating.in' => 'Kriteria penilaian tidak valid.',
            'note.required' => 'Catatan wajib diisi jika guru tidak hadir.',
        ]);

        $now = Carbon::now(config('app.timezone'));
        $date = $now->toDateString();

        if (!$user->classes()->where('classes.id', $validated['class_id'])->exists()) {
            throw ValidationException::withMessages([
                'message' => ['Anda tidak memiliki akses untuk menilai kelas ini.'],
            ]);
        }

        $teacher = Teacher::query()
            ->where('is_active', true)
            ->whereHas('subjects', fn ($query) => $query->where('subjects.id', $validated['subject_id']))
            ->find($validated['teacher_id']);

        if (!$teacher) {
            throw ValidationException::withMessages([
                'message' => ['Guru tidak aktif atau tidak mengajar mapel yang dipilih.'],
            ]);
        }

        $classSchedules = Schedule::query()
            ->where('class_id', $validated['class_id'])
            ->where('day_of_week', $now->dayOfWeekIso)
            ->with(['period:id,label,start_time,end_time'])
            ->get();
        $scheduleBlock = $this->scheduleBlocks($classSchedules)->first(
            fn (array $block) => $block['period_ids']->contains((int) $validated['period_id'])
                && (int) $block['first']->subject_id === (int) $validated['subject_id']
                && (int) $block['first']->teacher_id === (int) $validated['teacher_id']
        );
        if ($classSchedules->isNotEmpty() && !$scheduleBlock) {
            throw ValidationException::withMessages([
                'message' => ['Jam pelajaran, mata pelajaran, dan guru harus sesuai dengan jadwal kelas hari ini.'],
            ]);
        }

        if (isset($validated['period_end_id'])) {
            $periodId = (int) $validated['period_id'];
            $periodEndId = (int) $validated['period_end_id'];
            $startPeriod = Period::findOrFail($periodId);
            $endPeriod = Period::findOrFail($periodEndId);

            if ($endPeriod->start_time < $startPeriod->start_time) {
                throw ValidationException::withMessages([
                    'period_end_id' => ['Jam akhir harus sama dengan atau setelah jam mulai.'],
                ]);
            }

            $periodIds = $this->periodIdsBetween($startPeriod, $endPeriod);
            if ($scheduleBlock && $periodIds->diff($scheduleBlock['period_ids'])->isNotEmpty()) {
                throw ValidationException::withMessages([
                    'period_end_id' => ['Jam akhir tidak boleh melewati rentang jadwal kelas hari ini.'],
                ]);
            }
        } else {
            $periodIds = $scheduleBlock['period_ids'] ?? collect([(int) $validated['period_id']]);
            $periodId = $scheduleBlock
                ? (int) $scheduleBlock['first']->period_id
                : (int) $validated['period_id'];
            $periodEndId = $scheduleBlock
                ? (int) $scheduleBlock['last']->period_id
                : $periodId;
        }

        $reportedAbsence = Attendance::query()
            ->reportedAbsences()
            ->whereDate('date', $date)
            ->where(function ($query) use ($validated, $periodIds) {
                $query->where(function ($manualQuery) use ($validated, $periodIds) {
                    $manualQuery->where('class_id', $validated['class_id'])
                        ->whereIn('period_id', $periodIds->all());
                })->orWhereHas('schedule', fn ($scheduleQuery) => $scheduleQuery
                    ->where('class_id', $validated['class_id'])
                    ->whereIn('period_id', $periodIds->all()));
            })
            ->first();

        if ($reportedAbsence) {
            throw ValidationException::withMessages([
                'message' => ["Absensi sudah tercatat di Data Absensi dengan status {$reportedAbsence->status_label} dan tidak dapat diubah pada form penilaian."],
            ]);
        }

        $holiday = Holiday::whereDate('date', $date)->first();
        if ($holiday) {
            throw ValidationException::withMessages([
                'message' => ["Hari ini libur: {$holiday->name}."],
            ]);
        }

        $period = Period::findOrFail($periodId);
        $periodEnd = Period::findOrFail($periodEndId);
        $start = Carbon::parse($date . ' ' . $period->start_time, config('app.timezone'));
        $end = Carbon::parse($date . ' ' . $periodEnd->end_time, config('app.timezone'));

        if ($now->lt($start)) {
            throw ValidationException::withMessages([
                'message' => ['Penilaian hanya dapat diisi saat jam pelajaran berlangsung.'],
            ]);
        }

        if ($now->gt($end)) {
            throw ValidationException::withMessages([
                'message' => ['Jam pelajaran sudah lewat. Penilaian tidak dapat diisi lagi.'],
            ]);
        }

        $attributes = [
            'class_id' => $validated['class_id'],
            'period_id' => $periodId,
            'period_end_id' => $periodEndId,
            'date' => $date,
            'recorded_by' => $user->id,
        ];
        $values = [
            'subject_id' => $validated['subject_id'],
            'teacher_id' => $validated['teacher_id'],
            'rating' => $validated['teacher_present'] ? $validated['rating'] : null,
            'teacher_present' => $validated['teacher_present'],
            'note' => $validated['note'] ?? null,
        ];

        $evaluation = DB::transaction(function () use ($attributes, $values, $periodIds, $period, $periodEnd) {
            $existingEvaluations = TeacherEvaluation::query()
                ->where('class_id', $attributes['class_id'])
                ->whereDate('date', $attributes['date'])
                ->where('recorded_by', $attributes['recorded_by'])
                ->with(['period:id,start_time,end_time', 'periodEnd:id,start_time,end_time'])
                ->lockForUpdate()
                ->get();
            $overlappingEvaluations = $existingEvaluations->filter(function (TeacherEvaluation $existing) use ($period, $periodEnd): bool {
                $existingStart = $existing->period?->start_time;
                $existingEnd = ($existing->periodEnd ?? $existing->period)?->end_time;

                return $existingStart !== null
                    && $existingEnd !== null
                    && $existingStart < $periodEnd->end_time
                    && $existingEnd > $period->start_time;
            });
            $existing = $overlappingEvaluations->firstWhere('period_id', $attributes['period_id'])
                ?? $overlappingEvaluations->first(fn (TeacherEvaluation $existing): bool => $periodIds->contains((int) $existing->period_id));

            if ($overlappingEvaluations->count() > 1 || ($overlappingEvaluations->isNotEmpty() && ! $existing)) {
                throw ValidationException::withMessages([
                    'period_id' => ['Rentang jam bertumpang tindih dengan penilaian yang sudah tersimpan.'],
                ]);
            }

            if ($existing) {
                $existing->update($attributes + $values);

                return $existing->fresh();
            }

            return TeacherEvaluation::create($attributes + $values);
        });

        return response()->json([
            'message' => 'Penilaian guru berhasil disimpan.',
            'data' => [
                'id' => $evaluation->id,
                'class_id' => $evaluation->class_id,
                'period_id' => $evaluation->period_id,
                'period_end_id' => $evaluation->period_end_id,
                'subject_id' => $evaluation->subject_id,
                'teacher_id' => $evaluation->teacher_id,
                'date' => $evaluation->date->toDateString(),
                'rating' => $evaluation->rating,
                'teacher_present' => $evaluation->teacher_present,
                'note' => $evaluation->note,
            ],
        ]);
    }

    private function scheduleBlocks(Collection $schedules): Collection
    {
        if ($schedules->isEmpty()) {
            return collect();
        }

        $periodIndexes = Period::query()
            ->orderBy('start_time')
            ->pluck('id')
            ->flip()
            ->all();
        $blocks = collect();

        foreach ($schedules->groupBy('class_id') as $classSchedules) {
            $currentBlock = collect();
            $orderedSchedules = $classSchedules
                ->sortBy(fn (Schedule $schedule) => $schedule->period->start_time)
                ->values();

            foreach ($orderedSchedules as $schedule) {
                $previous = $currentBlock->last();
                $previousIndex = $previous ? ($periodIndexes[$previous->period_id] ?? null) : null;
                $currentIndex = $periodIndexes[$schedule->period_id] ?? null;
                $continuesBlock = $previous
                    && (int) $previous->subject_id === (int) $schedule->subject_id
                    && (int) $previous->teacher_id === (int) $schedule->teacher_id
                    && $previousIndex !== null
                    && $currentIndex === $previousIndex + 1;

                if (!$continuesBlock && $currentBlock->isNotEmpty()) {
                    $blocks->push($currentBlock);
                    $currentBlock = collect();
                }

                $currentBlock->push($schedule);
            }

            if ($currentBlock->isNotEmpty()) {
                $blocks->push($currentBlock);
            }
        }

        return $blocks->map(fn (Collection $block) => [
            'first' => $block->first(),
            'last' => $block->last(),
            'period_ids' => $block->pluck('period_id')
                ->map(fn ($periodId) => (int) $periodId)
                ->values(),
        ]);
    }

    private function periodRangeLabel(Period $start, Period $end): string
    {
        return $start->id === $end->id
            ? $start->label
            : "{$start->label} – {$end->label}";
    }

    private function periodIdsBetween(Period $start, Period $end): Collection
    {
        return Period::query()
            ->where('start_time', '>=', $start->start_time)
            ->where('start_time', '<=', $end->start_time)
            ->orderBy('start_time')
            ->pluck('id')
            ->map(fn ($periodId) => (int) $periodId)
            ->values();
    }
}
