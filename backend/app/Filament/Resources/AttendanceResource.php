<?php

namespace App\Filament\Resources;

use App\Filament\Resources\AttendanceResource\Pages;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Period;
use App\Models\SchoolClass;
use App\Models\Subject;
use App\Models\Teacher;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Auth;

class AttendanceResource extends Resource
{
    protected static ?string $model = Attendance::class;
    protected static ?string $navigationIcon = 'heroicon-o-clipboard-document-check';
    protected static ?string $navigationGroup = 'Absensi';
    protected static ?string $navigationLabel = 'Data Absensi';
    protected static ?string $modelLabel = 'Absensi Guru';
    protected static ?string $pluralModelLabel = 'Data Absensi Guru';
    protected static ?int $navigationSort = 1;

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Select::make('class_id')
                    ->label('Kelas')
                    ->options(fn (): array => SchoolClass::query()->orderBy('name')->pluck('name', 'id')->all())
                    ->required(fn (string $context, ?Attendance $record): bool => self::isManualEntry($context, $record))
                    ->visible(fn (string $context, ?Attendance $record): bool => self::isManualEntry($context, $record)),
                Forms\Components\DatePicker::make('date')
                    ->label('Tanggal')
                    ->default(now()->toDateString())
                    ->disabledOn('edit')
                    ->required(),
                Forms\Components\Select::make('period_id')
                    ->label('Jam Pelajaran')
                    ->options(fn (): array => Period::query()
                        ->orderBy('start_time')
                        ->get(['id', 'label', 'start_time', 'end_time'])
                        ->mapWithKeys(fn (Period $period): array => [
                            $period->id => "{$period->label} (" . substr($period->start_time, 0, 5) . ' - ' . substr($period->end_time, 0, 5) . ')',
                        ])
                        ->all())
                    ->required(fn (string $context, ?Attendance $record): bool => self::isManualEntry($context, $record))
                    ->visible(fn (string $context, ?Attendance $record): bool => self::isManualEntry($context, $record)),
                Forms\Components\Select::make('subject_id')
                    ->label('Mata Pelajaran')
                    ->options(fn (): array => Subject::query()->orderBy('name')->pluck('name', 'id')->all())
                    ->required(fn (string $context, ?Attendance $record): bool => self::isManualEntry($context, $record))
                    ->visible(fn (string $context, ?Attendance $record): bool => self::isManualEntry($context, $record)),
                Forms\Components\Select::make('teacher_id')
                    ->label('Guru')
                    ->options(fn (): array => Teacher::query()
                        ->where('is_active', true)
                        ->orderBy('name')
                        ->pluck('name', 'id')
                        ->all())
                    ->required(fn (string $context, ?Attendance $record): bool => self::isManualEntry($context, $record))
                    ->visible(fn (string $context, ?Attendance $record): bool => self::isManualEntry($context, $record)),
                Forms\Components\Select::make('schedule_id')
                    ->label('Jadwal Pelajaran')
                    ->relationship('schedule', 'id')
                    ->getOptionLabelFromRecordUsing(fn ($record) => "{$record->schoolClass?->name} - {$record->subject?->name} ({$record->teacher?->name})")
                    ->disabled()
                    ->required(fn (string $context, ?Attendance $record): bool => $context === 'edit' && (bool) $record?->schedule_id)
                    ->visible(fn (string $context, ?Attendance $record): bool => $context === 'edit' && (bool) $record?->schedule_id),
                Forms\Components\Select::make('status')
                    ->label('Status Kehadiran')
                    ->options(fn (string $context): array => $context === 'create'
                        ? [
                            'izin' => 'Izin',
                            'sakit' => 'Sakit',
                            'dinas' => 'Dinas Luar',
                        ]
                        : [
                            'hadir' => 'Hadir',
                            'terlambat' => 'Terlambat',
                            'kosong' => 'Kosong (Tidak Hadir)',
                            'izin' => 'Izin',
                            'sakit' => 'Sakit',
                            'dinas' => 'Dinas Luar',
                        ])
                    ->required(),
                Forms\Components\TimePicker::make('arrived_at')
                    ->label('Jam Datang')
                    ->seconds(false)
                    ->visibleOn('edit'),
                Forms\Components\TextInput::make('late_minutes')
                    ->label('Menit Keterlambatan')
                    ->numeric()
                    ->default(0)
                    ->visibleOn('edit'),
                Forms\Components\Textarea::make('note')
                    ->label('Catatan / Alasan Koreksi')
                    ->helperText('Wajib diisi bila melakukan koreksi data kehadiran')
                    ->required(fn (string $context): bool => $context === 'edit')
                    ->maxLength(500),
            ]);
    }

    private static function isManualEntry(string $context, ?Attendance $record): bool
    {
        return $context === 'create' || ! $record?->schedule_id;
    }

    public static function table(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn (Builder $query): Builder => $query->with([
                'schedule.schoolClass',
                'schedule.period',
                'schedule.subject',
                'schedule.teacher',
                'schoolClass',
                'period',
                'subject',
                'teacher',
            ]))
            ->columns([
                Tables\Columns\TextColumn::make('date')
                    ->label('Tanggal')
                    ->date('d M Y')
                    ->sortable(),
                Tables\Columns\TextColumn::make('class_display')
                    ->label('Kelas')
                    ->state(fn (Attendance $record): string => $record->schedule?->schoolClass?->name ?? $record->schoolClass?->name ?? '-'),
                Tables\Columns\TextColumn::make('period_display')
                    ->label('Jam Ke')
                    ->state(fn (Attendance $record): string => $record->schedule?->period?->label ?? $record->period?->label ?? '-')
                    ->description(fn (Attendance $record): ?string => ($period = $record->schedule?->period ?? $record->period)
                        ? substr($period->start_time, 0, 5) . ' - ' . substr($period->end_time, 0, 5)
                        : null),
                Tables\Columns\TextColumn::make('subject_display')
                    ->label('Mata Pelajaran')
                    ->state(fn (Attendance $record): string => $record->schedule?->subject?->name ?? $record->subject?->name ?? '-'),
                Tables\Columns\TextColumn::make('subject_category')
                    ->label('Kategori Mapel')
                    ->state(fn (Attendance $record): string => $record->schedule?->subject?->category ?? $record->subject?->category ?? 'Belum dikategorikan')
                    ->badge()
                    ->color('gray'),
                Tables\Columns\TextColumn::make('teacher_display')
                    ->label('Guru')
                    ->state(fn (Attendance $record): string => $record->schedule?->teacher?->name ?? $record->teacher?->name ?? '-'),
                Tables\Columns\TextColumn::make('status')
                    ->label('Status')
                    ->badge()
                    ->color(fn (string $state): string => match ($state) {
                        'hadir' => 'success',
                        'terlambat' => 'warning',
                        'kosong' => 'danger',
                        'izin', 'sakit', 'dinas' => 'info',
                        default => 'gray',
                    })
                    ->formatStateUsing(fn (string $state): string => $state === 'dinas' ? 'Dinas Luar' : ucfirst($state)),
                Tables\Columns\TextColumn::make('arrived_at')
                    ->label('Jam Datang')
                    ->time('H:i')
                    ->description(fn (Attendance $record) => $record->late_minutes > 0 ? "+{$record->late_minutes} mnt" : null)
                    ->placeholder('-'),
                Tables\Columns\TextColumn::make('note')
                    ->label('Catatan')
                    ->limit(25)
                    ->tooltip(fn ($state) => $state)
                    ->placeholder('-'),
                Tables\Columns\TextColumn::make('recordedBy.name')
                    ->label('Dicatat Oleh')
                    ->toggleable(isToggledHiddenByDefault: true),
                Tables\Columns\TextColumn::make('updatedBy.name')
                    ->label('Dikoreksi Oleh')
                    ->placeholder('-')
                    ->toggleable(isToggledHiddenByDefault: true),
            ])
            ->defaultSort('date', 'desc')
            ->filters([
                Tables\Filters\Filter::make('date')
                    ->form([
                        Forms\Components\DatePicker::make('from')->label('Dari Tanggal'),
                        Forms\Components\DatePicker::make('until')->label('Sampai Tanggal'),
                    ])
                    ->query(function ($query, array $data) {
                        return $query
                            ->when($data['from'], fn ($q) => $q->whereDate('date', '>=', $data['from']))
                            ->when($data['until'], fn ($q) => $q->whereDate('date', '<=', $data['until']));
                    }),
                Tables\Filters\SelectFilter::make('status')
                    ->label('Status')
                    ->options([
                        'hadir' => 'Hadir',
                        'terlambat' => 'Terlambat',
                        'kosong' => 'Kosong',
                        'izin' => 'Izin',
                        'sakit' => 'Sakit',
                        'dinas' => 'Dinas Luar',
                    ]),
                Tables\Filters\SelectFilter::make('class')
                    ->label('Kelas')
                    ->options(fn (): array => SchoolClass::query()->orderBy('name')->pluck('name', 'id')->all())
                    ->query(function (Builder $query, array $data): Builder {
                        $classId = $data['value'] ?? null;

                        return $query->when($classId, fn (Builder $query) => $query->where(function (Builder $query) use ($classId) {
                            $query->whereHas('schedule', fn (Builder $scheduleQuery) => $scheduleQuery->where('class_id', $classId))
                                ->orWhere('class_id', $classId);
                        }));
                    }),
                Tables\Filters\SelectFilter::make('teacher')
                    ->label('Guru')
                    ->options(fn (): array => Teacher::query()->orderBy('name')->pluck('name', 'id')->all())
                    ->query(function (Builder $query, array $data): Builder {
                        $teacherId = $data['value'] ?? null;

                        return $query->when($teacherId, fn (Builder $query) => $query->where(function (Builder $query) use ($teacherId) {
                            $query->whereHas('schedule', fn (Builder $scheduleQuery) => $scheduleQuery->where('teacher_id', $teacherId))
                                ->orWhere('teacher_id', $teacherId);
                        }));
                    }),
                Tables\Filters\SelectFilter::make('subject_category')
                    ->label('Kategori Mapel')
                    ->options(fn (): array => Subject::query()
                        ->whereNotNull('category')
                        ->where('category', '<>', '')
                        ->distinct()
                        ->orderBy('category')
                        ->pluck('category', 'category')
                        ->all())
                    ->query(function (Builder $query, array $data): Builder {
                        $category = $data['value'] ?? null;

                        return $query->when($category, fn (Builder $query): Builder => $query->forSubjectCategory($category));
                    }),
            ])
            ->actions([
                Tables\Actions\EditAction::make()
                    ->label('Koreksi')
                    ->mutateRecordDataUsing(function (array $data): array {
                        return $data;
                    })
                    ->using(function (Attendance $record, array $data): Attendance {
                        $oldData = $record->toArray();
                        $user = Auth::user();

                        $changes = [
                            'status' => $data['status'],
                            'arrived_at' => $data['arrived_at'] ?? null,
                            'late_minutes' => $data['late_minutes'] ?? 0,
                            'note' => $data['note'],
                            'updated_by' => $user->id,
                        ];

                        if (! $record->schedule_id) {
                            $changes += [
                                'class_id' => $data['class_id'],
                                'period_id' => $data['period_id'],
                                'subject_id' => $data['subject_id'],
                                'teacher_id' => $data['teacher_id'],
                            ];
                        }

                        $record->update($changes);

                        AuditLog::log(
                            actor: $user,
                            action: 'update',
                            tableName: 'attendances',
                            recordId: $record->id,
                            detail: [
                                'reason' => $data['note'],
                                'before' => $oldData,
                                'after' => $record->fresh()->toArray(),
                            ]
                        );

                        return $record;
                    }),
            ])
            ->bulkActions([
                //
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ManageAttendances::route('/'),
        ];
    }
}

