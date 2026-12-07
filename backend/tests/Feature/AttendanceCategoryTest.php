<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Period;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AttendanceCategoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_attendances_are_filtered_by_category_for_scheduled_and_manual_records(): void
    {
        $admin = User::create([
            'name' => 'Admin',
            'email' => 'admin@example.test',
            'password' => bcrypt('password'),
            'role' => 'admin',
        ]);
        $scheduledClass = SchoolClass::create([
            'name' => 'X IPA 1',
            'academic_year' => '2026/2027',
        ]);
        $manualClass = SchoolClass::create([
            'name' => 'X IPA 2',
            'academic_year' => '2026/2027',
        ]);
        $otherManualClass = SchoolClass::create([
            'name' => 'X IPA 3',
            'academic_year' => '2026/2027',
        ]);
        $period = Period::create([
            'label' => 'Jam ke-1',
            'start_time' => '07:00:00',
            'end_time' => '08:00:00',
        ]);
        $teacher = Teacher::create([
            'name' => 'Pak Ahmad',
            'is_active' => true,
        ]);
        $scheduledSubject = Subject::create([
            'name' => 'Matematika',
            'category' => 'Umum',
        ]);
        $manualSubject = Subject::create([
            'name' => 'Bahasa Indonesia',
            'category' => 'Umum',
        ]);
        $otherSubject = Subject::create([
            'name' => 'Produktif',
            'category' => 'Kejuruan',
        ]);
        $schedule = Schedule::create([
            'class_id' => $scheduledClass->id,
            'day_of_week' => 1,
            'period_id' => $period->id,
            'subject_id' => $scheduledSubject->id,
            'teacher_id' => $teacher->id,
        ]);

        Attendance::create([
            'schedule_id' => $schedule->id,
            'date' => '2026-12-04',
            'status' => 'hadir',
            'recorded_by' => $admin->id,
        ]);
        Attendance::create([
            'class_id' => $manualClass->id,
            'period_id' => $period->id,
            'subject_id' => $manualSubject->id,
            'teacher_id' => $teacher->id,
            'date' => '2026-12-04',
            'status' => 'izin',
            'recorded_by' => $admin->id,
        ]);
        Attendance::create([
            'class_id' => $otherManualClass->id,
            'period_id' => $period->id,
            'subject_id' => $otherSubject->id,
            'teacher_id' => $teacher->id,
            'date' => '2026-12-04',
            'status' => 'izin',
            'recorded_by' => $admin->id,
        ]);

        $this->assertEquals(
            2,
            Attendance::query()->forSubjectCategory('Umum')->count()
        );
        $this->assertEquals(
            1,
            Attendance::query()->forSubjectCategory('Kejuruan')->count()
        );
    }
}
