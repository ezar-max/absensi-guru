<x-filament-widgets::widget>
    <section class="school-identity-card" aria-labelledby="school-identity-title">
        <img
            class="school-identity-card__photo"
            src="{{ asset('images/school-building.jpg') }}"
            alt=""
            aria-hidden="true"
        />
        <div class="school-identity-card__overlay" aria-hidden="true"></div>

        <div class="school-identity-card__content">
            <div class="school-identity-card__brand">
                <img
                    class="school-identity-card__logo"
                    src="{{ asset('images/school-logo.png') }}"
                    alt="Logo SMKN 1 Gunung Putri"
                />
                <div>
                    <p class="school-identity-card__eyebrow">Identitas Sekolah</p>
                    <h2 class="school-identity-card__title" id="school-identity-title">SMKN 1 Gunung Putri</h2>
                    <p class="school-identity-card__location">Gunung Putri · Kabupaten Bogor</p>
                </div>
            </div>

            <p class="school-identity-card__motto">“Disiplin Hari Ini, Prestasi Esok Nanti”</p>

            <nav class="school-identity-card__actions" aria-label="Navigasi cepat data sekolah">
                <a class="school-identity-card__action" href="{{ route('filament.admin.resources.teachers.index') }}">
                    <x-heroicon-m-user-group class="school-identity-card__action-icon" />
                    <span>Data Guru</span>
                    <x-heroicon-m-arrow-right class="school-identity-card__arrow" />
                </a>
                <a class="school-identity-card__action" href="{{ route('filament.admin.resources.school-classes.index') }}">
                    <x-heroicon-m-academic-cap class="school-identity-card__action-icon" />
                    <span>Data Kelas</span>
                    <x-heroicon-m-arrow-right class="school-identity-card__arrow" />
                </a>
                <a class="school-identity-card__action" href="{{ route('filament.admin.pages.manage-schedule-grid') }}">
                    <x-heroicon-m-calendar-days class="school-identity-card__action-icon" />
                    <span>Jadwal Pembelajaran</span>
                    <x-heroicon-m-arrow-right class="school-identity-card__arrow" />
                </a>
            </nav>
        </div>
    </section>
</x-filament-widgets::widget>
