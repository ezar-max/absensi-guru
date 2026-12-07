<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('majors', function (Blueprint $table) {
            $table->id();
            $table->string('name', 50)->unique();
            $table->timestamps();
        });

        DB::table('classes')
            ->select('major')
            ->whereNotNull('major')
            ->where('major', '<>', '')
            ->distinct()
            ->orderBy('major')
            ->get()
            ->each(function (object $class): void {
                $name = trim($class->major);

                if ($name !== '') {
                    DB::table('majors')->insertOrIgnore([
                        'name' => $name,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            });
    }

    public function down(): void
    {
        Schema::dropIfExists('majors');
    }
};
