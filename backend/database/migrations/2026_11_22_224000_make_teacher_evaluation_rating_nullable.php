<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('teacher_evaluations', function (Blueprint $table) {
            $table->string('rating', 20)->nullable()->change();
        });
    }

    public function down(): void
    {
        DB::table('teacher_evaluations')
            ->whereNull('rating')
            ->update(['rating' => 'kurang']);

        Schema::table('teacher_evaluations', function (Blueprint $table) {
            $table->string('rating', 20)->nullable(false)->change();
        });
    }
};
