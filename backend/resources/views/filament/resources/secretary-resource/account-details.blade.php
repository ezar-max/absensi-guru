<div class="space-y-6">
    <dl class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
            <dt class="text-sm font-medium text-gray-500">Nama</dt>
            <dd class="mt-1 text-sm text-gray-950">{{ $record->name }}</dd>
        </div>
        <div>
            <dt class="text-sm font-medium text-gray-500">NIS</dt>
            <dd class="mt-1 text-sm text-gray-950">{{ $record->nis ?: '-' }}</dd>
        </div>
        <div>
            <dt class="text-sm font-medium text-gray-500">Kelas</dt>
            <dd class="mt-1 text-sm text-gray-950">{{ $record->classes->pluck('name')->join(', ') ?: '-' }}</dd>
        </div>
        <div>
            <dt class="text-sm font-medium text-gray-500">Status</dt>
            <dd class="mt-1 text-sm text-gray-950">{{ $record->is_active ? 'Aktif' : 'Nonaktif' }}</dd>
        </div>
    </dl>

    <div class="rounded-lg bg-gray-50 p-4 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-200">
        Password lama tidak dapat ditampilkan karena disimpan dalam bentuk hash. Gunakan aksi
        <span class="font-semibold">Reset Sandi</span> pada akun ini untuk mengatur kata sandi baru.
    </div>

    <section>
        <h3 class="text-base font-semibold text-gray-950 dark:text-white">Aktivitas terbaru</h3>
        <div class="mt-3 divide-y divide-gray-200 rounded-lg border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
            @forelse ($activities as $activity)
                <div class="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p class="text-sm font-medium text-gray-950 dark:text-white">
                            {{ ucfirst(str_replace('_', ' ', $activity->action)) }}
                            @if ($activity->table_name)
                                <span class="font-normal text-gray-500">— {{ $activity->table_name }}</span>
                            @endif
                        </p>
                        @if ($activity->record_id)
                            <p class="text-xs text-gray-500">ID data: {{ $activity->record_id }}</p>
                        @endif
                    </div>
                    <time class="text-xs text-gray-500">{{ $activity->created_at->format('d M Y, H:i:s') }}</time>
                </div>
            @empty
                <p class="p-3 text-sm text-gray-500">Belum ada aktivitas yang tercatat.</p>
            @endforelse
        </div>
    </section>
</div>
