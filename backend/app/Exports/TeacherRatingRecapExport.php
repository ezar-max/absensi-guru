<?php

namespace App\Exports;

use App\Models\Attendance;
use App\Models\Setting;
use App\Models\TeacherEvaluation;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithEvents;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Events\AfterSheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class TeacherRatingRecapExport implements FromCollection, ShouldAutoSize, WithEvents, WithHeadings, WithStyles
{
    protected int $month;
    protected int $year;

    public function __construct(int $month, int $year)
    {
        $this->month = $month;
        $this->year = $year;
    }

    public function collection(): Collection
    {
        $startDate = Carbon::create($this->year, $this->month, 1)->startOfMonth()->toDateString();
        $endDate = Carbon::create($this->year, $this->month, 1)->endOfMonth()->toDateString();

        $ratings = collect(TeacherEvaluation::RATINGS)->mapWithKeys(
            fn (array $rating) => [$rating['value'] => $rating['label']]
        );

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
            ->orderBy('date')
            ->orderBy('id')
            ->get()
            ->reject(fn (TeacherEvaluation $evaluation): bool => $reportedAbsences->contains(
                fn (Attendance $attendance): bool => $evaluation->isCoveredByReportedAbsence($attendance)
            ))
            ->values();

        $evaluationRows = $evaluations->map(fn (TeacherEvaluation $evaluation) => [
            'date' => $evaluation->date->toDateString(),
            'class' => $evaluation->schoolClass?->name ?? '-',
            'major' => $evaluation->schoolClass?->major ?? '-',
            'period' => $evaluation->periodRangeLabel() ?: '-',
            'subject' => $evaluation->subject?->name ?? '-',
            'teacher' => $evaluation->teacher?->name ?? '-',
            'nip' => $evaluation->teacher?->nip ?? '-',
            'teacher_presence' => $evaluation->teacher_present === null
                ? 'Belum dicatat'
                : ($evaluation->teacher_present ? 'Guru masuk' : 'Guru tidak masuk'),
            'rating' => $evaluation->rating === null
                ? 'Tidak dinilai'
                : ($ratings[$evaluation->rating] ?? $evaluation->rating),
            'note' => $evaluation->note ?? '-',
            'recorded_by' => $evaluation->recordedBy?->name ?? '-',
        ]);
        $attendanceRows = $reportedAbsences->map(function (Attendance $attendance): array {
            $schoolClass = $attendance->schedule?->schoolClass ?? $attendance->schoolClass;
            $period = $attendance->schedule?->period ?? $attendance->period;
            $subject = $attendance->schedule?->subject ?? $attendance->subject;
            $teacher = $attendance->schedule?->teacher ?? $attendance->teacher;

            return [
                'date' => $attendance->date->toDateString(),
                'class' => $schoolClass?->name ?? '-',
                'major' => $schoolClass?->major ?? '-',
                'period' => $period?->label ?? '-',
                'subject' => $subject?->name ?? '-',
                'teacher' => $teacher?->name ?? '-',
                'nip' => $teacher?->nip ?? '-',
                'teacher_presence' => 'Guru tidak masuk (' . $attendance->status_label . ')',
                'rating' => 'Tidak dinilai',
                'note' => $attendance->note ?? '-',
                'recorded_by' => $attendance->recordedBy?->name ?? '-',
            ];
        });

        return $evaluationRows
            ->concat($attendanceRows)
            ->sortBy('date')
            ->values();
    }

    public function headings(): array
    {
        return [
            'Tanggal',
            'Kelas',
            'Jurusan',
            'Jam Pelajaran',
            'Mata Pelajaran',
            'Nama Guru',
            'NIP',
            'Kehadiran Guru',
            'Penilaian',
            'Catatan',
            'Dicatat Oleh',
        ];
    }

    public function styles(Worksheet $sheet): array
    {
        return [
            1 => ['font' => ['bold' => true]],
        ];
    }

    public function registerEvents(): array
    {
        return [
            AfterSheet::class => function (AfterSheet $event): void {
                $sheet = $event->sheet->getDelegate();
                $startRow = $sheet->getHighestRow() + 3;
                $lastRow = $startRow + 6;
                $name = trim((string) Setting::get('recap_signatory_name', ''));
                $nip = trim((string) Setting::get('recap_signatory_nip', ''));

                $sheet->mergeCells("I{$startRow}:K{$startRow}");
                $sheet->mergeCells('I' . ($startRow + 1) . ':K' . ($startRow + 1));
                $sheet->mergeCells('I' . ($startRow + 2) . ':K' . ($startRow + 4));
                $sheet->mergeCells('I' . ($startRow + 5) . ':K' . ($startRow + 5));
                $sheet->mergeCells('I' . $lastRow . ':K' . $lastRow);

                $sheet->setCellValue("I{$startRow}", 'Gunungputri, ' . now()->locale('id')->translatedFormat('d F Y'));
                $sheet->setCellValue('I' . ($startRow + 1), 'Kurikulum');
                $sheet->setCellValue('I' . ($startRow + 5), $name !== '' ? $name : 'NAMA');
                $sheet->setCellValue('I' . $lastRow, 'NIP.' . ($nip !== '' ? ' ' . $nip : ''));

                $sheet->getStyle("I{$startRow}:K{$lastRow}")
                    ->getAlignment()
                    ->setHorizontal(Alignment::HORIZONTAL_CENTER)
                    ->setVertical(Alignment::VERTICAL_BOTTOM);

                for ($row = $startRow + 2; $row <= $startRow + 4; $row++) {
                    $sheet->getRowDimension($row)->setRowHeight(18);
                }
            },
        ];
    }

    private function slotKey(string $date, ?int $classId, ?int $periodId): string
    {
        return "{$date}:".($classId ?? 0).':'.($periodId ?? 0);
    }
}
