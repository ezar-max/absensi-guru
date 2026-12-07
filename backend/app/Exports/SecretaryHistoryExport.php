<?php

namespace App\Exports;

use App\Models\Attendance;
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

class SecretaryHistoryExport implements FromCollection, ShouldAutoSize, WithEvents, WithHeadings, WithStyles
{
    public function __construct(
        private array $classIds,
        private string $filter
    ) {}

    public function collection(): Collection
    {
        $attendanceQuery = Attendance::query()
            ->where(function ($query) {
                $query->whereHas('schedule', fn ($scheduleQuery) => $scheduleQuery->whereIn('class_id', $this->classIds))
                    ->orWhereIn('class_id', $this->classIds);
            })
            ->with([
                'schedule.schoolClass:id,name',
                'schedule.period:id,label,start_time,end_time',
                'schedule.subject:id,name,category',
                'schedule.teacher:id,name',
                'schoolClass:id,name',
                'period:id,label,start_time,end_time',
                'subject:id,name,category',
                'teacher:id,name',
                'recordedBy:id,name',
            ]);

        if ($this->filter === 'terlambat') {
            $attendanceQuery->where('status', 'terlambat');
        } elseif ($this->filter === 'kosong') {
            $attendanceQuery->where('status', 'kosong');
        }

        $attendanceRows = $attendanceQuery->get()->map(function (Attendance $attendance): array {
            $period = $attendance->schedule?->period ?? $attendance->period;
            $subject = $attendance->schedule?->subject ?? $attendance->subject;
            $teacher = $attendance->schedule?->teacher ?? $attendance->teacher;
            $class = $attendance->schedule?->schoolClass ?? $attendance->schoolClass;

            return [
                'date' => $attendance->date->toDateString(),
                'class' => $class?->name ?? '-',
                'category' => $subject?->category ?: 'Belum dikategorikan',
                'subject' => $subject?->name ?? '-',
                'teacher' => $teacher?->name ?? '-',
                'period' => $period
                    ? $period->label . ' (' . substr($period->start_time, 0, 5) . '–' . substr($period->end_time, 0, 5) . ')'
                    : '-',
                'presence' => $attendance->status_label,
                'rating' => '-',
                'arrived_at' => $attendance->arrived_at ? substr($attendance->arrived_at, 0, 5) : '-',
                'late_minutes' => $attendance->late_minutes,
                'note' => $attendance->note ?? '-',
                'recorded_by' => $attendance->recordedBy?->name ?? '-',
                '_sort_time' => $period?->start_time ?? '',
            ];
        });

        $evaluationRows = collect();

        if ($this->filter !== 'terlambat') {
            $ratings = collect(TeacherEvaluation::RATINGS)->pluck('label', 'value');
            $evaluationQuery = TeacherEvaluation::query()
                ->whereIn('class_id', $this->classIds)
                ->with([
                    'schoolClass:id,name',
                    'period:id,label,start_time,end_time',
                    'periodEnd:id,label,start_time,end_time',
                    'subject:id,name,category',
                    'teacher:id,name',
                    'recordedBy:id,name',
                ]);

            if ($this->filter === 'kosong') {
                $evaluationQuery->where('teacher_present', false);
            }

            $evaluationRows = $evaluationQuery->get()->map(fn (TeacherEvaluation $evaluation): array => [
                'date' => $evaluation->date->toDateString(),
                'class' => $evaluation->schoolClass?->name ?? '-',
                'category' => $evaluation->subject?->category ?: 'Belum dikategorikan',
                'subject' => $evaluation->subject?->name ?? '-',
                'teacher' => $evaluation->teacher?->name ?? '-',
                'period' => $evaluation->periodRangeLabel() ?: '-',
                'presence' => $evaluation->teacher_present === null
                    ? 'Belum dicatat'
                    : ($evaluation->teacher_present ? 'Guru hadir' : 'Guru tidak hadir'),
                'rating' => $evaluation->rating === null
                    ? 'Tidak dinilai'
                    : ($ratings[$evaluation->rating] ?? $evaluation->rating),
                'arrived_at' => '-',
                'late_minutes' => '-',
                'note' => $evaluation->note ?? '-',
                'recorded_by' => $evaluation->recordedBy?->name ?? '-',
                '_sort_time' => $evaluation->period?->start_time ?? '',
            ]);
        }

        return $attendanceRows
            ->concat($evaluationRows)
            ->sortBy(fn (array $row): string => $row['date'] . ' ' . $row['_sort_time'], SORT_STRING, true)
            ->map(function (array $row): array {
                unset($row['_sort_time']);

                return $row;
            })
            ->values();
    }

    public function headings(): array
    {
        return [
            'Tanggal',
            'Kelas',
            'Kategori Mapel',
            'Mata Pelajaran',
            'Guru',
            'Jam Pelajaran',
            'Kehadiran Guru',
            'Penilaian',
            'Jam Datang',
            'Menit Terlambat',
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
                $signatureStart = $sheet->getHighestRow() + 3;
                $signatureLines = [
                    'Gunungputri, ' . Carbon::now()->locale('id')->translatedFormat('d F Y'),
                    'Mengetahui,',
                    'Wakil Kepala Sekolah Bidang Kurikulum',
                    '',
                    '',
                    '____________________________',
                    'NIP. _______________________',
                ];

                foreach ($signatureLines as $offset => $line) {
                    $row = $signatureStart + $offset;
                    $sheet->mergeCells("I{$row}:L{$row}");
                    $sheet->setCellValue("I{$row}", $line);
                }

                $signatureEnd = $signatureStart + count($signatureLines) - 1;
                $sheet->getStyle("I{$signatureStart}:L{$signatureEnd}")
                    ->getAlignment()
                    ->setHorizontal(Alignment::HORIZONTAL_CENTER);
                $sheet->getStyle("I" . ($signatureStart + 1) . ":L" . ($signatureStart + 2))
                    ->getFont()
                    ->setBold(true);
                $sheet->getRowDimension($signatureStart + 4)->setRowHeight(30);
            },
        ];
    }
}
