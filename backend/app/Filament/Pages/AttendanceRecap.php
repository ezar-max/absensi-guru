<?php

namespace App\Filament\Pages;

use App\Exports\TeacherRatingRecapExport;
use App\Models\Attendance;
use App\Models\TeacherEvaluation;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Filament\Pages\Page;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class AttendanceRecap extends Page
{
    protected static ?string $navigationIcon = 'heroicon-o-chart-bar';
    protected static ?string $navigationGroup = 'Absensi';
    protected static ?string $navigationLabel = 'Rekap Kehadiran';
    protected static ?string $title = 'Rekapitulasi Kehadiran Bulanan';
    protected static ?int $navigationSort = 2;
    protected static string $view = 'filament.pages.attendance-recap';

    public int $month;
    public int $year;
    public string $search = '';
    public ?int $selectedEvaluationId = null;
    public ?int $selectedAttendanceId = null;

    public function mount(): void
    {
        $this->month = (int) now()->month;
        $this->year = (int) now()->year;
    }

    public function getMonthOptions(): array
    {
        return [
            1 => 'Januari',
            2 => 'Februari',
            3 => 'Maret',
            4 => 'April',
            5 => 'Mei',
            6 => 'Juni',
            7 => 'Juli',
            8 => 'Agustus',
            9 => 'September',
            10 => 'Oktober',
            11 => 'November',
            12 => 'Desember',
        ];
    }

    public function exportExcel(): BinaryFileResponse
    {
        $fileName = "rekap-kehadiran-guru-{$this->year}-{$this->month}.xlsx";

        return Excel::download(new TeacherRatingRecapExport($this->month, $this->year), $fileName);
    }

    public function exportPdf()
    {
        $monthName = Carbon::create($this->year, $this->month, 1)->translatedFormat('F Y');
        $items = (new TeacherRatingRecapExport($this->month, $this->year))->collection()->toArray();
        $pdf = Pdf::loadView('exports.recap-pdf', [
            'monthName' => $monthName,
            'items' => $items,
        ])->setPaper('a4', 'landscape');

        return response()->streamDownload(
            fn () => print($pdf->output()),
            "rekap-kehadiran-guru-{$this->year}-{$this->month}.pdf"
        );
    }

    public function showDetails(int $recordId, string $recordType = 'evaluation'): void
    {
        [$startDate, $endDate] = $this->dateRange();

        if ($recordType === 'attendance') {
            abort_unless(
                Attendance::query()
                    ->reportedAbsences()
                    ->whereKey($recordId)
                    ->whereBetween('date', [$startDate, $endDate])
                    ->exists(),
                404
            );

            $this->selectedAttendanceId = $recordId;
            $this->selectedEvaluationId = null;

            return;
        }

        abort_unless(
            TeacherEvaluation::query()
                ->whereKey($recordId)
                ->whereBetween('date', [$startDate, $endDate])
                ->exists(),
            404
        );

        $this->selectedEvaluationId = $recordId;
        $this->selectedAttendanceId = null;
    }

    public function closeDetails(): void
    {
        $this->selectedEvaluationId = null;
        $this->selectedAttendanceId = null;
    }

    public function getViewData(): array
    {
        [$startDate, $endDate] = $this->dateRange();
        $reportedAbsences = Attendance::query()
            ->reportedAbsences()
            ->with([
                'schedule.schoolClass:id,name,major',
                'schedule.period:id,label,start_time,end_time',
                'schedule.subject:id,name',
                'schedule.teacher:id,name,nip',
                'schoolClass:id,name,major',
                'period:id,label,start_time,end_time',
                'subject:id,name',
                'teacher:id,name,nip',
                'recordedBy:id,name',
            ])
            ->whereBetween('date', [$startDate, $endDate])
            ->get();
        $evaluations = TeacherEvaluation::query()
            ->with([
                'schoolClass:id,name,major',
                'period:id,label,start_time,end_time',
                'periodEnd:id,label,start_time,end_time',
                'subject:id,name',
                'teacher:id,name,nip',
                'recordedBy:id,name',
            ])
            ->whereBetween('date', [$startDate, $endDate])
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->get()
            ->reject(fn (TeacherEvaluation $evaluation): bool => $reportedAbsences->contains(
                fn (Attendance $attendance): bool => $evaluation->isCoveredByReportedAbsence($attendance)
            ))
            ->values();

        $ratingLabels = collect(TeacherEvaluation::RATINGS)->pluck('label', 'value');
        $teacherIds = $evaluations->pluck('teacher_id')
            ->merge($reportedAbsences->map(fn (Attendance $attendance) => $attendance->schedule?->teacher_id ?? $attendance->teacher_id))
            ->unique()
            ->values();
        $teacherSummaries = $teacherIds
            ->map(function (int $teacherId) use ($evaluations, $reportedAbsences, $ratingLabels) {
                $teacherEvaluations = $evaluations->where('teacher_id', $teacherId);
                $teacherAttendances = $reportedAbsences->filter(
                    fn (Attendance $attendance): bool => (int) ($attendance->schedule?->teacher_id ?? $attendance->teacher_id) === $teacherId
                );
                $teacher = $teacherEvaluations->first()?->teacher
                    ?? $teacherAttendances->first()?->schedule?->teacher
                    ?? $teacherAttendances->first()?->teacher;
                $ratingCounts = $ratingLabels
                    ->keys()
                    ->mapWithKeys(fn (string $rating) => [
                        $rating => $teacherEvaluations->where('rating', $rating)->count(),
                    ]);
                $highestRatingCount = $ratingCounts->max() ?? 0;
                $topRatingValues = $ratingCounts
                    ->filter(fn (int $count): bool => $highestRatingCount > 0 && $count === $highestRatingCount)
                    ->keys()
                    ->values();
                $dominantRatingValue = $highestRatingCount > 0 && $topRatingValues->count() === 1
                    ? (string) $topRatingValues->first()
                    : null;
                $hasRatingTie = $highestRatingCount > 0 && $topRatingValues->count() > 1;

                return [
                    'teacher' => $teacher?->name ?? '-',
                    'total' => $teacherEvaluations->count() + $teacherAttendances->count(),
                    'rating_counts' => $ratingCounts,
                    'kurang_count' => $ratingCounts['kurang'] ?? 0,
                    'dominant_rating_label' => $dominantRatingValue !== null
                        ? ($ratingLabels[$dominantRatingValue] ?? $dominantRatingValue)
                        : ($hasRatingTie ? 'Imbang' : 'Belum dinilai'),
                    'dominant_rating_tone' => $dominantRatingValue ?? ($hasRatingTie ? 'tie' : 'none'),
                ];
            })
            ->sortBy('teacher')
            ->sortByDesc('kurang_count')
            ->values();
        $attentionTeachers = $teacherSummaries
            ->filter(fn (array $summary) => $summary['kurang_count'] > 0)
            ->values();

        $evaluationRows = $evaluations->map(fn (TeacherEvaluation $evaluation) => [
            'id' => $evaluation->id,
            'record_type' => 'evaluation',
            'date' => $evaluation->date->toDateString(),
            'class' => $evaluation->schoolClass?->name ?? '-',
            'major' => $evaluation->schoolClass?->major ?? '-',
            'period' => $evaluation->periodRangeLabel() ?: '-',
            'subject' => $evaluation->subject?->name ?? '-',
            'teacher' => $evaluation->teacher?->name ?? '-',
            'teacher_presence' => $evaluation->teacher_present === null
                ? 'Belum dicatat'
                : ($evaluation->teacher_present ? 'Guru masuk' : 'Guru tidak masuk'),
            'teacher_present' => $evaluation->teacher_present,
            'attendance_status_label' => null,
            'rating' => $evaluation->rating === null
                ? 'Tidak dinilai'
                : ($ratingLabels[$evaluation->rating] ?? $evaluation->rating),
            'note' => $evaluation->note,
            'recorded_by' => $evaluation->recordedBy?->name ?? '-',
        ]);
        $attendanceRows = $reportedAbsences->map(function (Attendance $attendance): array {
            $schoolClass = $attendance->schedule?->schoolClass ?? $attendance->schoolClass;

            return [
                'id' => $attendance->id,
                'record_type' => 'attendance',
                'date' => $attendance->date->toDateString(),
                'class' => $schoolClass?->name ?? '-',
                'major' => $schoolClass?->major ?? '-',
                'period' => ($attendance->schedule?->period ?? $attendance->period)?->label ?? '-',
                'subject' => ($attendance->schedule?->subject ?? $attendance->subject)?->name ?? '-',
                'teacher' => ($attendance->schedule?->teacher ?? $attendance->teacher)?->name ?? '-',
                'teacher_presence' => 'Guru tidak masuk',
                'teacher_present' => false,
                'attendance_status_label' => $attendance->status_label,
                'rating' => 'Tidak dinilai',
                'note' => $attendance->note,
                'recorded_by' => $attendance->recordedBy?->name ?? '-',
            ];
        });
        $rows = $evaluationRows
            ->concat($attendanceRows)
            ->sortByDesc(fn (array $row): string => $row['date'] . '-' . sprintf('%010d', $row['id']))
            ->values();

        if (trim($this->search) !== '') {
            $query = mb_strtolower(trim($this->search));
            $rows = $rows->filter(fn (array $row) =>
                str_contains(mb_strtolower($row['teacher']), $query)
                || str_contains(mb_strtolower($row['class']), $query)
                || str_contains(mb_strtolower($row['subject']), $query)
                || str_contains(mb_strtolower($row['recorded_by']), $query)
                || str_contains(mb_strtolower($row['attendance_status_label'] ?? ''), $query)
                || str_contains(mb_strtolower($row['note'] ?? ''), $query)
            )->values();
        }

        $selectedEvaluation = $this->selectedEvaluationId
            ? TeacherEvaluation::query()
                ->with([
                    'schoolClass:id,name,major',
                    'period:id,label,start_time,end_time',
                    'periodEnd:id,label,start_time,end_time',
                    'subject:id,name',
                    'teacher:id,name,nip',
                    'recordedBy:id,name',
                ])
                ->whereKey($this->selectedEvaluationId)
                ->whereBetween('date', [$startDate, $endDate])
                ->first()
            : null;
        $selectedAttendance = $this->selectedAttendanceId
            ? Attendance::query()
                ->reportedAbsences()
                ->with([
                    'schedule.schoolClass:id,name,major',
                    'schedule.period:id,label,start_time,end_time',
                    'schedule.subject:id,name',
                    'schedule.teacher:id,name,nip',
                    'schoolClass:id,name,major',
                    'period:id,label,start_time,end_time',
                    'subject:id,name',
                    'teacher:id,name,nip',
                    'recordedBy:id,name',
                ])
                ->whereKey($this->selectedAttendanceId)
                ->whereBetween('date', [$startDate, $endDate])
                ->first()
            : null;

        $carbonStart = Carbon::parse($startDate);
        $carbonEnd = Carbon::parse($endDate);

        return [
            'rows' => $rows,
            'teacherSummaries' => $teacherSummaries,
            'attentionTeachers' => $attentionTeachers,
            'selectedEvaluation' => $selectedEvaluation,
            'totalSubmissions' => $evaluations->count() + $reportedAbsences->count(),
            'totalLowRatings' => $teacherSummaries->sum('kurang_count'),
            'teacherPresentCount' => $evaluations->filter(fn (TeacherEvaluation $evaluation) => $evaluation->teacher_present === true)->count(),
            'teacherAbsentCount' => $evaluations->filter(fn (TeacherEvaluation $evaluation) => $evaluation->teacher_present === false)->count() + $reportedAbsences->count(),
            'selectedAttendance' => $selectedAttendance,
            'periodLabel' => $carbonStart->translatedFormat('d F Y') . ' – ' . $carbonEnd->translatedFormat('d F Y'),
            'monthName' => $carbonStart->translatedFormat('F Y'),
        ];
    }

    private function dateRange(): array
    {
        $start = Carbon::create($this->year, $this->month, 1)->startOfMonth();

        return [$start->toDateString(), $start->copy()->endOfMonth()->toDateString()];
    }

    private function slotKey(string $date, ?int $classId, ?int $periodId): string
    {
        return "{$date}:".($classId ?? 0).':'.($periodId ?? 0);
    }
}
