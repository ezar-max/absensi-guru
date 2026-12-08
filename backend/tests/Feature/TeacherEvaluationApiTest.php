<?php

namespace Tests\Feature;

use App\Filament\Pages\AttendanceRecap;
use App\Exports\TeacherRatingRecapExport;
use App\Models\Attendance;
use App\Models\Period;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Setting;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeacherEvaluation;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Maatwebsite\Excel\Facades\Excel;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Tests\TestCase;

class TeacherEvaluationApiTest extends TestCase
{
    use RefreshDatabase;

    protected User $secretary;
    protected SchoolClass $assignedClass;
    protected SchoolClass $otherClass;
    protected Period $period;
    protected Subject $math;
    protected Subject $physics;
    protected Teacher $mathTeacher;
    protected Teacher $physicsTeacher;
    protected Schedule $schedule;

    protected function setUp(): void
    {
        parent::setUp();

        $this->secretary = User::create([
            'name' => 'Sekretaris',
            'nis' => '1022001',
            'email' => 'sekretaris@test.com',
            'password' => bcrypt('password'),
            'role' => 'secretary',
            'is_active' => true,
        ]);

        $this->assignedClass = SchoolClass::create([
            'name' => 'X-1',
            'academic_year' => '2026/2027',
        ]);
        $this->otherClass = SchoolClass::create([
            'name' => 'X-2',
            'academic_year' => '2026/2027',
        ]);
        $this->assignedClass->secretaries()->attach($this->secretary->id);

        $this->period = Period::create([
            'label' => 'Jam ke-1',
            'start_time' => '07:00:00',
            'end_time' => '07:45:00',
        ]);
        $this->math = Subject::create(['name' => 'Matematika']);
        $this->physics = Subject::create(['name' => 'Fisika']);

        $this->mathTeacher = Teacher::create([
            'name' => 'Guru Matematika',
            'is_active' => true,
        ]);
        $this->mathTeacher->subjects()->attach($this->math);

        $this->physicsTeacher = Teacher::create([
            'name' => 'Guru Fisika',
            'is_active' => true,
        ]);
        $this->physicsTeacher->subjects()->attach($this->physics);

        $this->schedule = Schedule::create([
            'class_id' => $this->assignedClass->id,
            'day_of_week' => 6,
            'period_id' => $this->period->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_options_include_only_the_secretarys_classes_and_subject_teacher_mappings(): void
    {
        $token = $this->secretary->createToken('test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/options');

        $response->assertOk()
            ->assertJsonPath('classes.0.id', $this->assignedClass->id)
            ->assertJsonPath('teachers.0.id', $this->physicsTeacher->id)
            ->assertJsonPath('ratings.0.value', 'sangat_baik')
            ->assertJsonPath('ratings.3.value', 'kurang');

        $this->assertSame(
            [$this->math->id],
            $response->json('teachers.1.subject_ids')
        );
    }

    public function test_secretary_can_submit_a_rating_without_an_optional_note(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 07:30:00'));
        $token = $this->secretary->createToken('test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'cukup',
                'teacher_present' => true,
            ]);

        $response->assertOk()
            ->assertJsonPath('message', 'Penilaian guru berhasil disimpan.')
            ->assertJsonPath('data.rating', 'cukup')
            ->assertJsonPath('data.teacher_present', true)
            ->assertJsonPath('data.note', null);

        $evaluation = TeacherEvaluation::query()->whereDate('date', '2026-11-21')->firstOrFail();
        $this->assertSame(1, TeacherEvaluation::query()->whereDate('date', '2026-11-21')->count());
        $this->assertTrue($evaluation->teacher_present);
    }

    public function test_secretary_cannot_submit_details_that_do_not_match_the_class_schedule(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-23 07:30:00', 'Asia/Jakarta'));
        Schedule::create([
            'class_id' => $this->assignedClass->id,
            'day_of_week' => 1,
            'period_id' => $this->period->id,
            'subject_id' => $this->physics->id,
            'teacher_id' => $this->physicsTeacher->id,
        ]);
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('message')
            ->assertJsonPath(
                'errors.message.0',
                'Jam pelajaran, mata pelajaran, dan guru harus sesuai dengan jadwal kelas hari ini.'
            );
    }

    public function test_submitted_rating_is_returned_in_secretary_history(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 07:30:00'));
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
                'note' => 'Datang tepat waktu.',
            ])
            ->assertOk();

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/history');

        $response->assertOk()
            ->assertJsonPath('data.0.type', 'penilaian')
            ->assertJsonPath('data.0.rating', 'baik')
            ->assertJsonPath('data.0.teacher_present', true)
            ->assertJsonPath('data.0.rating_label', 'Baik')
            ->assertJsonPath('data.0.note', 'Datang tepat waktu.');
    }

    public function test_secretary_cannot_submit_a_rating_after_the_period_ends(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 07:46:00', 'Asia/Jakarta'));
        $token = $this->secretary->createToken('test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
            ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('message')
            ->assertJsonPath('errors.message.0', 'Jam pelajaran sudah lewat. Penilaian tidak dapat diisi lagi.');
    }

    public function test_secretary_cannot_rate_a_class_they_are_not_assigned_to(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 07:30:00', 'Asia/Jakarta'));
        $token = $this->secretary->createToken('test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->otherClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
            ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('message')
            ->assertJsonPath('errors.message.0', 'Anda tidak memiliki akses untuk menilai kelas ini.');
    }

    public function test_today_schedules_include_rating_completion_and_deadline_state(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 07:30:00', 'Asia/Jakarta'));
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/today')
            ->assertOk()
            ->assertJsonPath('data.0.schedule_id', $this->schedule->id)
            ->assertJsonPath('data.0.class', 'X-1')
            ->assertJsonPath('data.0.can_rate', true)
            ->assertJsonPath('active_period_id', $this->period->id)
            ->assertJsonPath('data.0.rating', null);

        TeacherEvaluation::create([
            'class_id' => $this->assignedClass->id,
            'period_id' => $this->period->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
            'date' => '2026-11-21',
            'rating' => 'baik',
            'teacher_present' => true,
            'recorded_by' => $this->secretary->id,
        ]);
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/today')
            ->assertOk()
            ->assertJsonPath('data.0.rating', 'baik')
            ->assertJsonPath('data.0.teacher_present', true)
            ->assertJsonPath('data.0.rating_label', 'Baik');
    }

    public function test_secretary_today_api_uses_the_weekday_schedule_stored_in_database(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-23 07:30:00', 'Asia/Jakarta'));
        $schedule = Schedule::create([
            'class_id' => $this->assignedClass->id,
            'day_of_week' => 1,
            'period_id' => $this->period->id,
            'subject_id' => $this->physics->id,
            'teacher_id' => $this->physicsTeacher->id,
        ]);
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/today')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.schedule_id', $schedule->id)
            ->assertJsonPath('data.0.class_id', $this->assignedClass->id)
            ->assertJsonPath('data.0.period_id', $this->period->id)
            ->assertJsonPath('data.0.subject', $this->physics->name)
            ->assertJsonPath('data.0.teacher', $this->physicsTeacher->name)
            ->assertJsonPath('data.0.can_rate', true);
    }

    public function test_contiguous_periods_are_saved_as_one_teacher_evaluation_block(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 08:00:00', 'Asia/Jakarta'));
        $secondPeriod = Period::create([
            'label' => 'Jam ke-2',
            'start_time' => '07:45:00',
            'end_time' => '08:30:00',
        ]);
        $thirdPeriod = Period::create([
            'label' => 'Jam ke-3',
            'start_time' => '08:30:00',
            'end_time' => '09:00:00',
        ]);
        foreach ([$secondPeriod, $thirdPeriod] as $period) {
            Schedule::create([
                'class_id' => $this->assignedClass->id,
                'day_of_week' => 6,
                'period_id' => $period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
            ]);
        }
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/today')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.period', 'Jam ke-1 – Jam ke-3')
            ->assertJsonPath('data.0.start', '07:00')
            ->assertJsonPath('data.0.end', '09:00')
            ->assertJsonPath('data.0.period_ids', [
                $this->period->id,
                $secondPeriod->id,
                $thirdPeriod->id,
            ]);

        $payload = [
            'class_id' => $this->assignedClass->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
            'rating' => 'baik',
            'teacher_present' => true,
        ];
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', $payload + ['period_id' => $secondPeriod->id])
            ->assertOk()
            ->assertJsonPath('data.period_id', $this->period->id)
            ->assertJsonPath('data.period_end_id', $thirdPeriod->id);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', $payload + ['period_id' => $thirdPeriod->id])
            ->assertOk()
            ->assertJsonPath('data.period_id', $this->period->id);

        $this->assertDatabaseCount('teacher_evaluations', 1);
        $this->assertDatabaseHas('teacher_evaluations', [
            'class_id' => $this->assignedClass->id,
            'period_id' => $this->period->id,
            'period_end_id' => $thirdPeriod->id,
        ]);
    }

    public function test_secretary_can_choose_a_custom_end_period_for_one_evaluation(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 08:45:00', 'Asia/Jakarta'));
        $secondPeriod = Period::create([
            'label' => 'Jam ke-2',
            'start_time' => '07:45:00',
            'end_time' => '08:30:00',
        ]);
        $thirdPeriod = Period::create([
            'label' => 'Jam ke-3',
            'start_time' => '08:30:00',
            'end_time' => '09:00:00',
        ]);
        $fourthPeriod = Period::create([
            'label' => 'Jam ke-4',
            'start_time' => '09:00:00',
            'end_time' => '09:45:00',
        ]);
        Schedule::create([
            'class_id' => $this->assignedClass->id,
            'day_of_week' => 6,
            'period_id' => $secondPeriod->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
        ]);
        Schedule::create([
            'class_id' => $this->assignedClass->id,
            'day_of_week' => 6,
            'period_id' => $thirdPeriod->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
        ]);
        Schedule::create([
            'class_id' => $this->assignedClass->id,
            'day_of_week' => 6,
            'period_id' => $fourthPeriod->id,
            'subject_id' => $this->physics->id,
            'teacher_id' => $this->physicsTeacher->id,
        ]);
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $secondPeriod->id,
                'period_end_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('period_end_id');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $secondPeriod->id,
                'period_end_id' => $fourthPeriod->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('period_end_id');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $secondPeriod->id,
                'period_end_id' => $thirdPeriod->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
                'note' => 'Mengajar sampai jam ke-3.',
            ])
            ->assertOk()
            ->assertJsonPath('data.period_id', $secondPeriod->id)
            ->assertJsonPath('data.period_end_id', $thirdPeriod->id);

        $this->assertDatabaseCount('teacher_evaluations', 1);
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/today')
            ->assertOk()
            ->assertJsonPath('data.0.period', 'Jam ke-2 – Jam ke-3')
            ->assertJsonPath('data.0.period_ids', [$secondPeriod->id, $thirdPeriod->id]);
    }

    public function test_absence_in_a_custom_period_range_prevents_a_duplicate_rating(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 08:45:00', 'Asia/Jakarta'));
        $secondPeriod = Period::create([
            'label' => 'Jam ke-2',
            'start_time' => '07:45:00',
            'end_time' => '08:30:00',
        ]);
        $thirdPeriod = Period::create([
            'label' => 'Jam ke-3',
            'start_time' => '08:30:00',
            'end_time' => '09:00:00',
        ]);
        Schedule::create([
            'class_id' => $this->assignedClass->id,
            'day_of_week' => 6,
            'period_id' => $secondPeriod->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
        ]);
        $thirdSchedule = Schedule::create([
            'class_id' => $this->assignedClass->id,
            'day_of_week' => 6,
            'period_id' => $thirdPeriod->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
        ]);
        Attendance::create([
            'schedule_id' => $thirdSchedule->id,
            'date' => '2026-11-21',
            'status' => 'sakit',
            'note' => 'Guru sakit.',
            'recorded_by' => $this->secretary->id,
        ]);
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $secondPeriod->id,
                'period_end_id' => $thirdPeriod->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('message');
    }

    public function test_absence_in_any_period_locks_the_entire_teacher_evaluation_block(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 08:00:00', 'Asia/Jakarta'));
        $secondPeriod = Period::create([
            'label' => 'Jam ke-2',
            'start_time' => '07:45:00',
            'end_time' => '08:30:00',
        ]);
        $thirdPeriod = Period::create([
            'label' => 'Jam ke-3',
            'start_time' => '08:30:00',
            'end_time' => '09:00:00',
        ]);
        $secondSchedule = Schedule::create([
            'class_id' => $this->assignedClass->id,
            'day_of_week' => 6,
            'period_id' => $secondPeriod->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
        ]);
        Schedule::create([
            'class_id' => $this->assignedClass->id,
            'day_of_week' => 6,
            'period_id' => $thirdPeriod->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
        ]);
        Attendance::create([
            'schedule_id' => $secondSchedule->id,
            'date' => '2026-11-21',
            'status' => 'sakit',
            'note' => 'Guru sakit.',
            'recorded_by' => $this->secretary->id,
        ]);
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/today')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.attendance_locked', true)
            ->assertJsonPath('data.0.period_ids', [
                $this->period->id,
                $secondPeriod->id,
                $thirdPeriod->id,
            ])
            ->assertJsonPath('data.0.note', 'Guru sakit.');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $thirdPeriod->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('message');

        $this->assertDatabaseCount('teacher_evaluations', 0);
    }

    public function test_absence_in_a_later_period_replaces_the_whole_block_in_recap_and_export(): void
    {
        $secondPeriod = Period::create([
            'label' => 'Jam ke-2',
            'start_time' => '07:45:00',
            'end_time' => '08:30:00',
        ]);
        $secondSchedule = Schedule::create([
            'class_id' => $this->assignedClass->id,
            'day_of_week' => 6,
            'period_id' => $secondPeriod->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
        ]);
        TeacherEvaluation::create([
            'class_id' => $this->assignedClass->id,
            'period_id' => $this->period->id,
            'period_end_id' => $secondPeriod->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
            'date' => '2026-11-21',
            'rating' => 'baik',
            'teacher_present' => true,
            'recorded_by' => $this->secretary->id,
        ]);
        Attendance::create([
            'schedule_id' => $secondSchedule->id,
            'date' => '2026-11-21',
            'status' => 'sakit',
            'note' => 'Guru sakit.',
            'recorded_by' => $this->secretary->id,
        ]);

        $page = new AttendanceRecap();
        $page->month = 11;
        $page->year = 2026;
        $data = $page->getViewData();
        $this->assertCount(1, $data['rows']);
        $this->assertSame('attendance', $data['rows']->first()['record_type']);

        $export = (new TeacherRatingRecapExport(11, 2026))->collection();
        $this->assertCount(1, $export);
        $this->assertSame('Jam ke-2', $export->first()['period']);
    }

    public function test_recap_export_includes_current_gunungputri_date_and_configured_signatory(): void
    {
        Setting::set('recap_signatory_name', 'Nama Penguji');
        Setting::set('recap_signatory_nip', '1987654321');

        $path = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'teacher-recap-' . uniqid('', true) . '.xlsx';

        try {
            file_put_contents(
                $path,
                Excel::raw(new TeacherRatingRecapExport(11, 2026), \Maatwebsite\Excel\Excel::XLSX)
            );
            $sheet = IOFactory::load($path)->getActiveSheet();

            $this->assertSame(
                'Gunungputri, ' . now()->locale('id')->translatedFormat('d F Y'),
                $sheet->getCell('I4')->getValue()
            );
            $this->assertSame('Kurikulum', $sheet->getCell('I5')->getValue());
            $this->assertSame('Nama Penguji', $sheet->getCell('I9')->getValue());
            $this->assertSame('NIP. 1987654321', $sheet->getCell('I10')->getValue());
            $this->assertContains('I6:K8', $sheet->getMergeCells());
        } finally {
            if (file_exists($path)) {
                unlink($path);
            }
        }
    }

    public function test_manual_rating_is_returned_even_without_a_schedule_record(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 07:30:00', 'Asia/Jakarta'));
        $this->schedule->delete();
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
            ])
            ->assertOk();

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/today')
            ->assertOk()
            ->assertJsonPath('data.0.schedule_id', null)
            ->assertJsonPath('data.0.class', 'X-1')
            ->assertJsonPath('data.0.rating', 'baik');
    }

    public function test_secretary_cannot_rate_a_teacher_for_an_unrelated_subject(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 07:30:00', 'Asia/Jakarta'));
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->physicsTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('message')
            ->assertJsonPath('errors.message.0', 'Guru tidak aktif atau tidak mengajar mapel yang dipilih.');
    }

    public function test_teacher_presence_is_required_and_can_be_marked_absent(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 07:30:00', 'Asia/Jakarta'));
        $token = $this->secretary->createToken('test')->plainTextToken;
        $payload = [
            'class_id' => $this->assignedClass->id,
            'period_id' => $this->period->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
            'rating' => 'kurang',
        ];

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('teacher_present');

        $payloadWithoutRating = $payload;
        unset($payloadWithoutRating['rating']);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                ...$payloadWithoutRating,
                'teacher_present' => true,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('rating');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'teacher_present' => false,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('note');

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'teacher_present' => false,
                'note' => 'Guru tidak hadir karena sakit.',
            ]);

        $response->assertOk()
            ->assertJsonPath('data.teacher_present', false)
            ->assertJsonPath('data.rating', null)
            ->assertJsonPath('data.note', 'Guru tidak hadir karena sakit.');
        $evaluation = TeacherEvaluation::query()->firstOrFail();
        $this->assertFalse($evaluation->teacher_present);
        $this->assertNull($evaluation->rating);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/history')
            ->assertOk()
            ->assertJsonPath('data.0.rating', null)
            ->assertJsonPath('data.0.rating_label', 'Tidak dinilai')
            ->assertJsonPath('data.0.note', 'Guru tidak hadir karena sakit.');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/today')
            ->assertOk()
            ->assertJsonPath('data.0.teacher_present', false)
            ->assertJsonPath('data.0.rating', null)
            ->assertJsonPath('data.0.rating_label', 'Tidak dinilai');
    }

    public function test_history_can_filter_teacher_absence_evaluations(): void
    {
        $token = $this->secretary->createToken('test')->plainTextToken;
        $baseEvaluation = [
            'class_id' => $this->assignedClass->id,
            'period_id' => $this->period->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
            'date' => '2026-11-21',
            'recorded_by' => $this->secretary->id,
        ];

        TeacherEvaluation::create([
            ...$baseEvaluation,
            'date' => '2026-11-20',
            'rating' => 'baik',
            'teacher_present' => true,
        ]);
        TeacherEvaluation::create([
            ...$baseEvaluation,
            'rating' => null,
            'teacher_present' => false,
            'note' => 'Guru tidak hadir.',
        ]);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/history?teacher_present=0')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.teacher_present', false)
            ->assertJsonPath('data.0.note', 'Guru tidak hadir.');
    }

    public function test_admin_recap_combines_presence_rating_and_note_in_one_row(): void
    {
        TeacherEvaluation::create([
            'class_id' => $this->assignedClass->id,
            'period_id' => $this->period->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
            'date' => '2026-11-21',
            'rating' => null,
            'teacher_present' => false,
            'note' => 'Guru tidak hadir.',
            'recorded_by' => $this->secretary->id,
        ]);
        TeacherEvaluation::create([
            'class_id' => $this->otherClass->id,
            'period_id' => $this->period->id,
            'subject_id' => $this->physics->id,
            'teacher_id' => $this->physicsTeacher->id,
            'date' => '2026-11-21',
            'rating' => 'baik',
            'teacher_present' => true,
            'recorded_by' => $this->secretary->id,
        ]);

        $page = new AttendanceRecap();
        $page->month = 11;
        $page->year = 2026;
        $data = $page->getViewData();
        $absentRow = $data['rows']->firstWhere('note', 'Guru tidak hadir.');

        $this->assertCount(2, $data['rows']);
        $this->assertSame('Guru tidak masuk', $absentRow['teacher_presence']);
        $this->assertSame('Tidak dinilai', $absentRow['rating']);
        $this->assertSame('Guru tidak hadir.', $absentRow['note']);
        $this->assertSame(2, $data['totalSubmissions']);
        $this->assertSame(1, $data['teacherAbsentCount']);
        $this->assertCount(0, $data['attentionTeachers']);
        $this->assertSame(0, $data['totalLowRatings']);

        $page->showDetails($absentRow['id']);
        $this->assertSame('Guru tidak hadir.', $page->getViewData()['selectedEvaluation']->note);
    }

    public function test_admin_absence_is_locked_and_prefilled_for_the_secretary(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 07:30:00'));
        $admin = User::create([
            'name' => 'Admin',
            'email' => 'admin@test.com',
            'password' => bcrypt('password'),
            'role' => 'admin',
            'is_active' => true,
        ]);
        Attendance::create([
            'schedule_id' => null,
            'class_id' => $this->assignedClass->id,
            'period_id' => $this->period->id,
            'subject_id' => $this->physics->id,
            'teacher_id' => $this->physicsTeacher->id,
            'date' => '2026-11-21',
            'status' => 'sakit',
            'note' => 'Surat keterangan sakit',
            'recorded_by' => $admin->id,
        ]);
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/today')
            ->assertOk()
            ->assertJsonPath('data.0.attendance_locked', true)
            ->assertJsonPath('data.0.attendance_status', 'sakit')
            ->assertJsonPath('data.0.attendance_status_label', 'Sakit')
            ->assertJsonPath('data.0.teacher_present', false)
            ->assertJsonPath('data.0.subject_id', $this->physics->id)
            ->assertJsonPath('data.0.teacher_id', $this->physicsTeacher->id)
            ->assertJsonPath('data.0.subject', 'Fisika')
            ->assertJsonPath('data.0.teacher', 'Guru Fisika')
            ->assertJsonPath('data.0.rating', null)
            ->assertJsonPath('data.0.can_rate', false)
            ->assertJsonPath('data.0.note', 'Surat keterangan sakit');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('message');

        $this->assertDatabaseCount('teacher_evaluations', 0);
    }

    public function test_secretary_reported_absence_is_locked_and_prefilled_for_teacher_selection(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 07:30:00'));
        Attendance::create([
            'schedule_id' => $this->schedule->id,
            'date' => '2026-11-21',
            'status' => 'kosong',
            'note' => 'Guru piket mencatat guru tidak masuk.',
            'recorded_by' => $this->secretary->id,
        ]);
        $token = $this->secretary->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/today')
            ->assertOk()
            ->assertJsonPath('data.0.attendance_locked', true)
            ->assertJsonPath('data.0.attendance_status', 'kosong')
            ->assertJsonPath('data.0.attendance_status_label', 'Tidak Hadir')
            ->assertJsonPath('data.0.teacher_present', false)
            ->assertJsonPath('data.0.subject_id', $this->math->id)
            ->assertJsonPath('data.0.teacher_id', $this->mathTeacher->id)
            ->assertJsonPath('data.0.note', 'Guru piket mencatat guru tidak masuk.');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/teacher-ratings', [
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'rating' => 'baik',
                'teacher_present' => true,
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('message');

        $this->assertDatabaseCount('teacher_evaluations', 0);
    }

    public function test_manual_admin_absence_without_a_schedule_is_returned_to_the_secretary(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-21 07:30:00'));
        $admin = User::create([
            'name' => 'Admin Manual',
            'email' => 'admin_manual@test.com',
            'password' => bcrypt('password'),
            'role' => 'admin',
            'is_active' => true,
        ]);
        $class = SchoolClass::create([
            'name' => 'X-3',
            'academic_year' => '2026/2027',
        ]);
        $class->secretaries()->attach($this->secretary->id);
        Attendance::create([
            'schedule_id' => null,
            'class_id' => $class->id,
            'period_id' => $this->period->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
            'date' => '2026-11-21',
            'status' => 'izin',
            'recorded_by' => $admin->id,
        ]);
        $token = $this->secretary->createToken('test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/teacher-ratings/today')
            ->assertOk()
            ->assertJsonCount(2, 'data');
        $manualEntry = collect($response->json('data'))->firstWhere('class', 'X-3');

        $this->assertNotNull($manualEntry);
        $this->assertNull($manualEntry['schedule_id']);
        $this->assertSame('Izin', $manualEntry['attendance_status_label']);
        $this->assertTrue($manualEntry['attendance_locked']);
    }

    public function test_admin_absence_is_in_recap_and_replaces_a_duplicate_secretary_evaluation(): void
    {
        $admin = User::create([
            'name' => 'Admin Rekap',
            'email' => 'admin_rekap@test.com',
            'password' => bcrypt('password'),
            'role' => 'admin',
            'is_active' => true,
        ]);
        $attendance = Attendance::create([
            'schedule_id' => null,
            'class_id' => $this->assignedClass->id,
            'period_id' => $this->period->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
            'date' => '2026-11-21',
            'status' => 'dinas',
            'note' => 'Mengikuti kegiatan dinas luar',
            'recorded_by' => $admin->id,
        ]);
        TeacherEvaluation::create([
            'class_id' => $this->assignedClass->id,
            'period_id' => $this->period->id,
            'subject_id' => $this->math->id,
            'teacher_id' => $this->mathTeacher->id,
            'date' => '2026-11-21',
            'rating' => 'baik',
            'teacher_present' => true,
            'recorded_by' => $this->secretary->id,
        ]);

        $page = new AttendanceRecap();
        $page->month = 11;
        $page->year = 2026;
        $data = $page->getViewData();
        $row = $data['rows']->first();

        $this->assertCount(1, $data['rows']);
        $this->assertSame('attendance', $row['record_type']);
        $this->assertSame('Dinas Luar', $row['attendance_status_label']);
        $this->assertSame('Guru tidak masuk', $row['teacher_presence']);
        $this->assertSame(1, $data['totalSubmissions']);
        $this->assertSame(1, $data['teacherAbsentCount']);
        $this->assertSame(0, $data['teacherPresentCount']);
        $this->assertSame(1, $data['teacherSummaries'][0]['total']);
        $this->assertSame('Belum dinilai', $data['teacherSummaries'][0]['dominant_rating_label']);

        $page->showDetails($attendance->id, 'attendance');
        $this->assertSame($attendance->id, $page->getViewData()['selectedAttendance']->id);

        $export = (new TeacherRatingRecapExport(11, 2026))->collection();
        $this->assertCount(1, $export);
        $this->assertSame('Guru tidak masuk (Dinas Luar)', $export->first()['teacher_presence']);
    }

    public function test_recap_status_uses_most_frequent_rating_and_handles_ties(): void
    {
        foreach (range(1, 20) as $day) {
            TeacherEvaluation::create([
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'date' => sprintf('2026-11-%02d', $day),
                'rating' => 'sangat_baik',
                'teacher_present' => true,
                'recorded_by' => $this->secretary->id,
            ]);
        }

        foreach (range(21, 25) as $day) {
            TeacherEvaluation::create([
                'class_id' => $this->assignedClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->math->id,
                'teacher_id' => $this->mathTeacher->id,
                'date' => sprintf('2026-11-%02d', $day),
                'rating' => 'baik',
                'teacher_present' => true,
                'recorded_by' => $this->secretary->id,
            ]);
        }

        foreach ([['baik', 26], ['baik', 27], ['cukup', 28], ['cukup', 29]] as [$rating, $day]) {
            TeacherEvaluation::create([
                'class_id' => $this->otherClass->id,
                'period_id' => $this->period->id,
                'subject_id' => $this->physics->id,
                'teacher_id' => $this->physicsTeacher->id,
                'date' => sprintf('2026-11-%02d', $day),
                'rating' => $rating,
                'teacher_present' => true,
                'recorded_by' => $this->secretary->id,
            ]);
        }

        $page = new AttendanceRecap();
        $page->month = 11;
        $page->year = 2026;
        $summaries = $page->getViewData()['teacherSummaries'];
        $mathSummary = $summaries->firstWhere('teacher', $this->mathTeacher->name);
        $physicsSummary = $summaries->firstWhere('teacher', $this->physicsTeacher->name);

        $this->assertSame(20, $mathSummary['rating_counts']['sangat_baik']);
        $this->assertSame('Sangat baik', $mathSummary['dominant_rating_label']);
        $this->assertSame('sangat_baik', $mathSummary['dominant_rating_tone']);
        $this->assertSame('Imbang', $physicsSummary['dominant_rating_label']);
        $this->assertSame('tie', $physicsSummary['dominant_rating_tone']);
    }
}
