<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Attendance extends Model
{
    use HasFactory;

    protected $fillable = [
        'schedule_id',
        'class_id',
        'period_id',
        'subject_id',
        'teacher_id',
        'date',
        'status',
        'arrived_at',
        'late_minutes',
        'note',
        'recorded_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'date' => 'date',
            'late_minutes' => 'integer',
        ];
    }

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(Schedule::class, 'schedule_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function period(): BelongsTo
    {
        return $this->belongsTo(Period::class, 'period_id');
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(Teacher::class, 'teacher_id');
    }

    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function scopeReportedAbsences(Builder $query): Builder
    {
        return $query
            ->whereIn('status', ['kosong', 'izin', 'sakit', 'dinas']);
    }

    public function scopeForSubjectCategory(Builder $query, string $category): Builder
    {
        return $query->where(function (Builder $query) use ($category) {
            $query->whereHas('schedule.subject', fn (Builder $subjectQuery) => $subjectQuery->where('category', $category))
                ->orWhere(function (Builder $query) use ($category) {
                    $query->whereNull('schedule_id')
                        ->whereHas('subject', fn (Builder $subjectQuery) => $subjectQuery->where('category', $category));
                });
        });
    }

    public function getStatusLabelAttribute(): string
    {
        return match ($this->status) {
            'izin' => 'Izin',
            'sakit' => 'Sakit',
            'dinas' => 'Dinas Luar',
            'kosong' => 'Tidak Hadir',
            'hadir' => 'Hadir',
            'terlambat' => 'Terlambat',
            default => ucfirst($this->status),
        };
    }
}

