<?php

namespace Tests\Feature;

use App\Exports\SecretaryHistoryExport;
use App\Models\Attendance;
use App\Models\Period;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeacherEvaluation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Maatwebsite\Excel\Facades\Excel;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Tests\TestCase;

class HistoryExportTest extends TestCase
{
    use RefreshDatabase;

    protected User $secretary;
    protected SchoolClass $schoolClass;
    protected Subject $subject;
    protected Teacher $teacher;
    protected Period $period;

    protected function setUp(): void
    {
        parent::setUp();

        $this->secretary = User::create([
            'name' => 'Sekretaris',
            'email' => 'sekretaris@test.com',
            'password' => bcrypt('password'),
            'role' => 'secretary',
            'is_active' => true,
        ]);
        $this->schoolClass = SchoolClass::create([
            'name' => 'X-1',
            'academic_year' => '2026/2027',
        ]);
        $this->schoolClass->secretaries()->attach($this->secretary->id);
        $this->subject = Subject::create([
            'name' => 'Matematika',
            'category' => 'Umum',
        ]);
        $this->teacher = Teacher::create([
            'name' => 'Guru Matematika',
            'is_active' => true,
        ]);
        $this->period = Period::create([
            'label' => 'Jam ke-1',
            'start_time' => '07:00:00',
            'end_time' => '07:45:00',
        ]);
    }

    public function test_history_export_contains_class_attendance_and_rating_rows_with_signature(): void
    {
        $schedule = Schedule::create([
            'class_id' => $this->schoolClass->id,
            'day_of_week' => 5,
            'period_id' => $this->period->id,
            'subject_id' => $this->subject->id,
            'teacher_id' => $this->teacher->id,
        ]);
        Attendance::create([
            'schedule_id' => $schedule->id,
            'date' => '2026-12-04',
            'status' => 'kosong',
            'note' => 'Guru tidak hadir.',
            'recorded_by' => $this->secretary->id,
        ]);
        TeacherEvaluation::create([
            'class_id' => $this->schoolClass->id,
            'period_id' => $this->period->id,
            'subject_id' => $this->subject->id,
            'teacher_id' => $this->teacher->id,
            'date' => '2026-12-04',
            'rating' => null,
            'teacher_present' => false,
            'note' => 'Guru tidak hadir.',
            'recorded_by' => $this->secretary->id,
        ]);

        $export = new SecretaryHistoryExport([$this->schoolClass->id], 'all');
        $this->assertCount(2, $export->collection());
        $this->assertSame('Umum', $export->collection()->first()['category']);
        $this->assertCount(2, (new SecretaryHistoryExport([$this->schoolClass->id], 'kosong'))->collection());
        $this->assertCount(0, (new SecretaryHistoryExport([$this->schoolClass->id], 'terlambat'))->collection());

        $path = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'history-export-' . uniqid('', true) . '.xlsx';

        try {
            file_put_contents($path, Excel::raw($export, \Maatwebsite\Excel\Excel::XLSX));
            $sheet = IOFactory::load($path)->getActiveSheet();

            $this->assertSame('Wakil Kepala Sekolah Bidang Kurikulum', $sheet->getCell('I8')->getValue());
            $this->assertSame('NIP. _______________________', $sheet->getCell('I12')->getValue());
            $this->assertArrayHasKey('I12:L12', $sheet->getMergeCells());
        } finally {
            if (file_exists($path)) {
                unlink($path);
            }
        }
    }

    public function test_history_export_endpoint_downloads_the_selected_filter(): void
    {
        Excel::fake();
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->get('/api/history/export?filter=kosong')
            ->assertOk();

        Excel::assertDownloaded(
            'riwayat-absensi-kosong.xlsx',
            fn (SecretaryHistoryExport $export): bool => $export->collection()->isEmpty()
        );
    }
}
