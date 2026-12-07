<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            $table->foreignId('class_id')->nullable()->constrained('classes')->restrictOnDelete();
            $table->foreignId('period_id')->nullable()->constrained('periods')->restrictOnDelete();
            $table->foreignId('subject_id')->nullable()->constrained('subjects')->restrictOnDelete();
            $table->foreignId('teacher_id')->nullable()->constrained('teachers')->restrictOnDelete();
            $table->unique(
                ['class_id', 'period_id', 'date'],
                'uq_manual_attendance_class_period_date'
            );
            $table->foreignId('schedule_id')->nullable()->change();
        });
    }

    public function down(): void
    {
        $hasManualAttendances = DB::table('attendances')
            ->whereNull('schedule_id')
            ->whereNotNull('class_id')
            ->exists();

        if ($hasManualAttendances) {
            throw new \RuntimeException('Cannot remove manual attendance details while manual attendance records exist.');
        }

        Schema::table('attendances', function (Blueprint $table) {
            $table->dropUnique('uq_manual_attendance_class_period_date');
            $table->dropConstrainedForeignId('class_id');
            $table->dropConstrainedForeignId('period_id');
            $table->dropConstrainedForeignId('subject_id');
            $table->dropConstrainedForeignId('teacher_id');
            $table->foreignId('schedule_id')->nullable(false)->change();
        });
    }
};
