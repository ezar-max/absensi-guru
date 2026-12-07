<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('teacher_evaluations', function (Blueprint $table) {
            $table->foreignId('period_end_id')
                ->nullable()
                ->constrained('periods')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('teacher_evaluations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('period_end_id');
        });
    }
};
