<?php

namespace App\Filament\Widgets;

use App\Models\Attendance;
use Carbon\Carbon;
use Filament\Support\RawJs;
use Filament\Widgets\ChartWidget;
use InvalidArgumentException;

class AttendanceTrendChart extends ChartWidget
{
    protected static ?string $heading = 'Tren Presensi per Jurusan';
    protected static ?string $description = 'Persentase kehadiran bulanan, termasuk guru yang terlambat.';
    protected static ?string $maxHeight = '18rem';

    protected int | string | array $columnSpan = 'full';

    public ?string $filter = '6m';

    public function updatedFilter(?string $filter): void
    {
        if (! in_array($filter, ['3m', '6m', '12m'], true)) {
            throw new InvalidArgumentException('Rentang grafik presensi tidak valid.');
        }

        $this->cachedData = null;
    }

    protected function getFilters(): ?array
    {
        return [
            '3m' => '3 bulan',
            '6m' => '6 bulan',
            '12m' => '12 bulan',
        ];
    }

    protected function getType(): string
    {
        return 'bar';
    }

    protected function getData(): array
    {
        $monthCount = match ($this->filter) {
            '3m' => 3,
            '6m' => 6,
            '12m' => 12,
            default => throw new InvalidArgumentException('Rentang grafik presensi tidak valid.'),
        };

        $endDate = Carbon::today();
        $startMonth = $endDate->copy()->startOfMonth()->subMonths($monthCount - 1);
        $records = Attendance::query()
            ->leftJoin('schedules as attendance_schedules', 'attendances.schedule_id', '=', 'attendance_schedules.id')
            ->leftJoin('classes as schedule_classes', 'attendance_schedules.class_id', '=', 'schedule_classes.id')
            ->leftJoin('classes as manual_classes', 'attendances.class_id', '=', 'manual_classes.id')
            ->whereBetween('attendances.date', [$startMonth->toDateString(), $endDate->toDateString()])
            ->selectRaw("COALESCE(NULLIF(schedule_classes.major, ''), NULLIF(manual_classes.major, ''), 'Belum diatur') AS major")
            ->selectRaw('attendances.date AS attendance_date')
            ->selectRaw("SUM(CASE WHEN attendances.status IN ('hadir', 'terlambat') THEN 1 ELSE 0 END) AS attended_count")
            ->selectRaw('COUNT(*) AS total_count')
            ->groupByRaw("COALESCE(NULLIF(schedule_classes.major, ''), NULLIF(manual_classes.major, ''), 'Belum diatur'), attendances.date")
            ->get()
            ->groupBy('major');

        $months = collect(range(0, $monthCount - 1))
            ->map(fn (int $offset) => $startMonth->copy()->addMonths($offset));
        $labels = $months
            ->map(fn (Carbon $month) => $month->locale('id')->translatedFormat('M Y'))
            ->all();
        $datasets = [];
        $majors = $records->keys()->sort(SORT_NATURAL | SORT_FLAG_CASE)->values();

        foreach ($majors as $index => $major) {
            $monthlyRecords = $records->get($major)->keyBy(
                fn ($record) => Carbon::parse($record->attendance_date)->format('Y-m')
            );
            $color = 'hsl(' . (($index * 67) % 360) . ', 68%, 45%)';

            $datasets[] = [
                'label' => $major,
                'data' => $months
                    ->map(function (Carbon $month) use ($monthlyRecords): ?float {
                        $record = $monthlyRecords->get($month->format('Y-m'));

                        if (! $record || (int) $record->total_count === 0) {
                            return null;
                        }

                        return round(((int) $record->attended_count / (int) $record->total_count) * 100, 1);
                    })
                    ->all(),
                'borderColor' => $color,
                'backgroundColor' => $color,
                'borderWidth' => 1,
                'borderRadius' => 4,
                'maxBarThickness' => 36,
            ];
        }

        return [
            'datasets' => $datasets,
            'labels' => $labels,
        ];
    }

    protected function getOptions(): array | RawJs | null
    {
        return [
            'scales' => [
                'y' => [
                    'beginAtZero' => true,
                    'max' => 100,
                    'title' => [
                        'display' => true,
                        'text' => 'Kehadiran (%)',
                    ],
                ],
            ],
        ];
    }
}
