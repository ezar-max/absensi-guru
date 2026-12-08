<x-filament-panels::page>
    <div class="attendance-recap space-y-6">
        <div class="recap-intro">
            <div class="recap-intro__copy">
                <span class="recap-eyebrow">
                    <x-heroicon-m-chart-bar class="h-4 w-4" aria-hidden="true" />
                    Laporan absensi
                </span>
                <p class="recap-intro__description">
                    Ringkasan kehadiran dan penilaian guru berdasarkan periode yang dipilih.
                </p>
            </div>
            <div class="recap-period-badge">
                <x-heroicon-m-calendar-days class="h-5 w-5" aria-hidden="true" />
                <span>{{ $periodLabel }}</span>
            </div>
        </div>

        <div class="recap-toolbar">
            <div class="recap-toolbar__filters">
                <div class="recap-field">
                    <label for="recap-month" class="recap-field__label">Bulan</label>
                    <select id="recap-month" wire:model.live="month" class="recap-select">
                        @foreach($this->getMonthOptions() as $monthNumber => $monthLabel)
                            <option value="{{ $monthNumber }}">{{ $monthLabel }}</option>
                        @endforeach
                    </select>
                </div>
                <div class="recap-field">
                    <label for="recap-year" class="recap-field__label">Tahun</label>
                    <select id="recap-year" wire:model.live="year" class="recap-select">
                        @for($yearOption = now()->year - 2; $yearOption <= now()->year + 2; $yearOption++)
                            <option value="{{ $yearOption }}">{{ $yearOption }}</option>
                        @endfor
                    </select>
                </div>
            </div>

            <div class="recap-toolbar__actions">
                <x-filament::button
                    type="button"
                    color="success"
                    size="sm"
                    icon="heroicon-m-document-arrow-down"
                    wire:click="exportExcel"
                >
                    Ekspor Excel
                </x-filament::button>
                <button
                    type="button"
                    wire:click="exportPdf"
                    class="recap-export-button"
                >
                    <x-heroicon-m-document-text class="h-4 w-4" />
                    Ekspor PDF
                </button>
            </div>
        </div>

        <div class="recap-kpi-grid">
            <article class="recap-card recap-card--total">
                <div>
                    <p class="recap-card__label">Total laporan</p>
                    <p class="recap-card__value">{{ $totalSubmissions }}</p>
                    <p class="recap-card__caption">Absensi dan penilaian</p>
                </div>
                <span class="recap-card-icon recap-card-icon--total">
                    <x-heroicon-m-clipboard-document-list class="h-6 w-6" aria-hidden="true" />
                </span>
            </article>
            <article class="recap-card recap-card--present">
                <div>
                    <p class="recap-card__label">Guru masuk</p>
                    <p class="recap-card__value">{{ $teacherPresentCount }}</p>
                    <p class="recap-card__caption">Tercatat hadir</p>
                </div>
                <span class="recap-card-icon recap-card-icon--present">
                    <x-heroicon-m-check-circle class="h-6 w-6" aria-hidden="true" />
                </span>
            </article>
            <article class="recap-card recap-card--absent">
                <div>
                    <p class="recap-card__label">Guru tidak masuk</p>
                    <p class="recap-card__value">{{ $teacherAbsentCount }}</p>
                    <p class="recap-card__caption">Perlu tindak lanjut</p>
                </div>
                <span class="recap-card-icon recap-card-icon--absent">
                    <x-heroicon-m-user-minus class="h-6 w-6" aria-hidden="true" />
                </span>
            </article>
        </div>

        <section
            @class([
                'recap-attention',
                'recap-attention--warning' => $attentionTeachers->isNotEmpty(),
                'recap-attention--clear' => $attentionTeachers->isEmpty(),
            ])
            aria-live="polite"
        >
            <div class="recap-attention__header">
                <div class="recap-attention__title">
                    <span class="recap-attention__icon">
                        @if($attentionTeachers->isNotEmpty())
                            <x-heroicon-m-exclamation-triangle class="h-5 w-5" aria-hidden="true" />
                        @else
                            <x-heroicon-m-check-circle class="h-5 w-5" aria-hidden="true" />
                        @endif
                    </span>
                    <div>
                        <h2 class="recap-panel__title">Guru perlu perhatian</h2>
                        <p class="recap-panel__description">
                            Guru dengan penilaian Kurang pada {{ $monthName }}.
                        </p>
                    </div>
                </div>
                <span class="recap-attention__count">{{ $totalLowRatings }} nilai Kurang</span>
            </div>

            @if($attentionTeachers->isNotEmpty())
                <div class="recap-attention__list">
                    @foreach($attentionTeachers as $teacher)
                        <div class="recap-attention__teacher">
                            <span>{{ $teacher['teacher'] }}</span>
                            <span class="recap-attention__teacher-count">
                                {{ $teacher['kurang_count'] }} Kurang
                            </span>
                        </div>
                    @endforeach
                </div>
            @else
                <div class="recap-attention__empty">
                    <x-heroicon-m-check-circle class="h-5 w-5" aria-hidden="true" />
                    <p>Tidak ada guru dengan nilai Kurang pada periode ini.</p>
                </div>
            @endif
        </section>

        <section class="recap-panel">
            <div class="recap-panel__header">
                <div>
                    <span class="recap-eyebrow">Ikhtisar penilaian</span>
                    <h2 class="recap-panel__title">Rekap Nilai Guru</h2>
                    <p class="recap-panel__description">Jumlah penilaian setiap guru pada periode terpilih.</p>
                </div>
                <span class="recap-section-count">{{ $teacherSummaries->count() }} guru</span>
            </div>
            <div class="recap-table-wrapper">
                <table class="recap-table recap-table--summary">
                    <thead>
                        <tr>
                            <th>Nama Guru</th>
                            <th class="text-center">Total</th>
                            <th class="text-center">Sangat baik</th>
                            <th class="text-center">Baik</th>
                            <th class="text-center">Cukup</th>
                            <th class="text-center">Kurang</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($teacherSummaries as $teacher)
                            <tr>
                                <td class="recap-teacher-name">{{ $teacher['teacher'] }}</td>
                                <td class="text-center">
                                    <span class="recap-count recap-count--total">{{ $teacher['total'] }}</span>
                                </td>
                                @foreach(\App\Models\TeacherEvaluation::RATINGS as $ratingOption)
                                    <td class="text-center">
                                        <span @class([
                                            'recap-count',
                                            'recap-count--low' => $ratingOption['value'] === 'kurang' && $teacher['rating_counts'][$ratingOption['value']] > 0,
                                        ])>
                                            {{ $teacher['rating_counts'][$ratingOption['value']] }}
                                        </span>
                                    </td>
                                @endforeach
                                <td>
                                    <span @class([
                                        'recap-status',
                                        'recap-status--excellent' => $teacher['dominant_rating_tone'] === 'sangat_baik',
                                        'recap-status--good' => $teacher['dominant_rating_tone'] === 'baik',
                                        'recap-status--fair' => $teacher['dominant_rating_tone'] === 'cukup',
                                        'recap-status--warning' => $teacher['dominant_rating_tone'] === 'kurang',
                                        'recap-status--neutral' => in_array($teacher['dominant_rating_tone'], ['tie', 'none'], true),
                                    ])>
                                        {{ $teacher['dominant_rating_label'] }}
                                    </span>
                                </td>
                            </tr>
                        @empty
                        <tr>
                            <td colspan="7" class="p-8 text-center text-sm text-slate-500 dark:text-gray-400">
                                Belum ada penilaian guru pada periode ini.
                            </td>
                        </tr>
                        @endforelse
                    </tbody>
                </table>
            </div>
        </section>

        <section class="recap-panel">
            <div class="recap-panel__header recap-panel__header--with-tools">
                <div>
                    <span class="recap-eyebrow">Rincian laporan</span>
                    <h2 class="recap-panel__title">Rekap Kehadiran Guru</h2>
                    <p class="recap-panel__description">Kehadiran, penilaian, dan catatan pengguna dalam satu daftar.</p>
                </div>
                <label class="recap-search">
                    <x-heroicon-m-magnifying-glass class="recap-search__icon" aria-hidden="true" />
                    <input
                        type="search"
                        wire:model.live.debounce.250ms="search"
                        placeholder="Cari guru, kelas, mapel, atau catatan..."
                        aria-label="Cari laporan kehadiran"
                        class="recap-search__input"
                    />
                </label>
            </div>

            <div class="recap-table-wrapper">
                <table class="recap-table recap-table--attendance">
                    <thead>
                        <tr>
                            <th>Tanggal</th>
                            <th>Kelas / Jurusan</th>
                            <th>Jam / Mapel</th>
                            <th>Guru</th>
                            <th class="text-center">Kehadiran</th>
                            <th class="text-center">Penilaian</th>
                            <th>Diisi oleh</th>
                            <th class="text-center">Detail</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($rows as $row)
                            <tr>
                                <td class="whitespace-nowrap text-xs font-semibold text-slate-600 dark:text-gray-300">
                                    {{ \Carbon\Carbon::parse($row['date'])->translatedFormat('d M Y') }}
                                </td>
                                <td>
                                    <div class="font-bold text-sm text-slate-900 dark:text-white">{{ $row['class'] }}</div>
                                    <div class="text-[11px] text-slate-400">{{ $row['major'] ?: 'Umum' }}</div>
                                </td>
                                <td>
                                    <div class="font-semibold text-sm text-slate-700 dark:text-gray-200">{{ $row['period'] }}</div>
                                    <div class="text-[11px] text-slate-400">{{ $row['subject'] }}</div>
                                </td>
                                <td class="whitespace-nowrap text-sm font-semibold text-slate-700 dark:text-gray-200">{{ $row['teacher'] }}</td>
                                <td class="text-center">
                                    <span @class([
                                        'recap-badge',
                                        'recap-badge--present' => $row['teacher_present'] === true,
                                        'recap-badge--absent' => $row['teacher_present'] === false,
                                        'recap-badge--unknown' => $row['teacher_present'] === null,
                                    ])>
                                        {{ $row['teacher_presence'] }}
                                    </span>
                                    @if($row['attendance_status_label'])
                                        <div class="recap-substatus">{{ $row['attendance_status_label'] }}</div>
                                    @endif
                                </td>
                                <td class="text-center">
                                    <span class="recap-badge recap-badge--rating">{{ $row['rating'] }}</span>
                                </td>
                                <td class="whitespace-nowrap text-xs font-semibold text-slate-600 dark:text-gray-300">{{ $row['recorded_by'] }}</td>
                                <td class="text-center">
                                    <button
                                        type="button"
                                        wire:click="showDetails({{ $row['id'] }}, '{{ $row['record_type'] }}')"
                                        class="recap-details-button"
                                    >
                                        <x-heroicon-m-eye class="h-4 w-4" aria-hidden="true" />
                                        Lihat
                                    </button>
                                </td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="8" class="recap-empty-state">
                                    <x-heroicon-o-clipboard-document-list class="mx-auto h-10 w-10 text-slate-400" />
                                    <p class="mt-3 text-sm font-bold text-slate-700 dark:text-gray-300">
                                        {{ trim($search) !== '' ? 'Tidak ada laporan yang cocok dengan pencarian.' : 'Belum ada laporan pada periode ini.' }}
                                    </p>
                                    <p class="mt-1 text-xs text-slate-400">Laporan dari form pengguna akan muncul di sini.</p>
                                </td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>
            </div>
        </section>
    </div>

    @if($selectedEvaluation || $selectedAttendance)
        @php
            $selectedRecord = $selectedAttendance ?? $selectedEvaluation;
            $selectedClass = $selectedAttendance?->schedule?->schoolClass ?? $selectedAttendance?->schoolClass ?? $selectedEvaluation?->schoolClass;
            $selectedPeriod = $selectedAttendance?->schedule?->period ?? $selectedAttendance?->period ?? $selectedEvaluation?->period;
            $selectedPeriodEnd = $selectedEvaluation?->periodEnd ?? $selectedPeriod;
            $selectedSubject = $selectedAttendance?->schedule?->subject ?? $selectedAttendance?->subject ?? $selectedEvaluation?->subject;
            $selectedTeacher = $selectedAttendance?->schedule?->teacher ?? $selectedAttendance?->teacher ?? $selectedEvaluation?->teacher;
        @endphp
        <div
            class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4"
            wire:click.self="closeDetails"
            wire:keydown.escape.window="closeDetails"
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="evaluation-detail-title"
                class="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl dark:bg-gray-800"
            >
                <div class="flex items-start justify-between gap-4">
                    <div>
                        <h2 id="evaluation-detail-title" class="text-lg font-bold text-slate-900 dark:text-white">
                            {{ $selectedAttendance ? 'Detail absensi admin' : 'Detail laporan guru' }}
                        </h2>
                        <p class="mt-1 text-sm text-slate-500 dark:text-gray-400">
                            {{ $selectedRecord->date->translatedFormat('d F Y') }}
                        </p>
                    </div>
                    <button
                        type="button"
                        wire:click="closeDetails"
                        aria-label="Tutup detail"
                        class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-gray-700"
                    >
                        <x-heroicon-m-x-mark class="h-5 w-5" />
                    </button>
                </div>

                <dl class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                        <dt class="text-xs font-semibold text-slate-500 dark:text-gray-400">Guru</dt>
                        <dd class="mt-1 font-bold text-slate-900 dark:text-white">{{ $selectedTeacher?->name ?? '-' }}</dd>
                    </div>
                    <div>
                        <dt class="text-xs font-semibold text-slate-500 dark:text-gray-400">Kehadiran</dt>
                        <dd class="mt-1 font-bold text-slate-900 dark:text-white">
                            @if($selectedAttendance)
                                Guru tidak masuk — {{ $selectedAttendance->status_label }}
                            @elseif($selectedEvaluation->teacher_present === null)
                                Belum dicatat
                            @elseif($selectedEvaluation?->teacher_present)
                                Guru masuk
                            @else
                                Guru tidak masuk
                            @endif
                        </dd>
                    </div>
                    <div>
                        <dt class="text-xs font-semibold text-slate-500 dark:text-gray-400">Kelas / Jurusan</dt>
                        <dd class="mt-1 font-bold text-slate-900 dark:text-white">
                            {{ $selectedClass?->name ?? '-' }} / {{ $selectedClass?->major ?: 'Umum' }}
                        </dd>
                    </div>
                    <div>
                        <dt class="text-xs font-semibold text-slate-500 dark:text-gray-400">Jam / Mata pelajaran</dt>
                        <dd class="mt-1 font-bold text-slate-900 dark:text-white">
                            {{ $selectedEvaluation?->periodRangeLabel() ?? $selectedPeriod?->label ?? '-' }}
                            @if($selectedPeriod)
                                ({{ substr($selectedPeriod->start_time, 0, 5) }} – {{ substr(($selectedPeriodEnd ?? $selectedPeriod)->end_time, 0, 5) }})
                            @endif
                            / {{ $selectedSubject?->name ?? '-' }}
                        </dd>
                    </div>
                    <div>
                        <dt class="text-xs font-semibold text-slate-500 dark:text-gray-400">Penilaian</dt>
                        <dd class="mt-1 font-bold text-slate-900 dark:text-white">
                            {{ $selectedAttendance || $selectedEvaluation?->rating === null
                                ? 'Tidak dinilai'
                                : (collect(\App\Models\TeacherEvaluation::RATINGS)->firstWhere('value', $selectedEvaluation->rating)['label'] ?? $selectedEvaluation->rating) }}
                        </dd>
                    </div>
                    <div>
                        <dt class="text-xs font-semibold text-slate-500 dark:text-gray-400">Diisi oleh</dt>
                        <dd class="mt-1 font-bold text-slate-900 dark:text-white">{{ $selectedRecord->recordedBy?->name ?? '-' }}</dd>
                    </div>
                </dl>

                <div class="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-gray-700 dark:bg-gray-900">
                    <h3 class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-gray-400">Catatan pengguna</h3>
                    <p class="mt-2 whitespace-pre-wrap text-sm text-slate-800 dark:text-gray-200">
                        {{ $selectedRecord->note ?: 'Tidak ada catatan.' }}
                    </p>
                </div>

                <div class="mt-5 flex justify-end">
                    <button
                        type="button"
                        wire:click="closeDetails"
                        class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-indigo-500"
                    >
                        Tutup
                    </button>
                </div>
            </section>
        </div>
    @endif
</x-filament-panels::page>
