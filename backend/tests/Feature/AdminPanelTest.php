<?php

namespace Tests\Feature;

use App\Filament\Pages\ManageSettings;
use App\Filament\Resources\SecretaryResource;
use App\Models\AuditLog;
use App\Models\Holiday;
use App\Models\Major;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class AdminPanelTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_user_is_redirected_to_admin_login(): void
    {
        $response = $this->get('/admin');
        $response->assertRedirect('/admin/login');
    }

    public function test_admin_can_access_admin_panel(): void
    {
        $admin = User::create([
            'name' => 'Admin Test',
            'email' => 'admin_test@test.com',
            'password' => bcrypt('password'),
            'role' => 'admin',
            'is_active' => true,
        ]);

        $response = $this->actingAs($admin)->get('/admin');
        $response->assertStatus(200);
    }

    public function test_admin_can_save_recap_signatory_settings(): void
    {
        $admin = User::create([
            'name' => 'Admin Pengaturan',
            'email' => 'admin_settings@test.com',
            'password' => bcrypt('password'),
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->actingAs($admin);

        Livewire::test(ManageSettings::class)
            ->set('recap_signatory_name', 'Nama Penguji')
            ->set('recap_signatory_nip', '1987654321')
            ->call('save')
            ->assertHasNoErrors();

        $this->assertDatabaseHas('settings', [
            'key' => 'recap_signatory_name',
            'value' => 'Nama Penguji',
        ]);
        $this->assertDatabaseHas('settings', [
            'key' => 'recap_signatory_nip',
            'value' => '1987654321',
        ]);
    }

    public function test_admin_can_access_major_management(): void
    {
        $admin = User::create([
            'name' => 'Admin Jurusan',
            'email' => 'admin_jurusan@test.com',
            'password' => bcrypt('password'),
            'role' => 'admin',
            'is_active' => true,
        ]);
        Major::create(['name' => 'PPLG']);

        $response = $this->actingAs($admin)->get('/admin/majors');

        $response->assertOk()
            ->assertSee('Kelola Jurusan')
            ->assertSee('PPLG')
            ->assertSee('Tambah Jurusan');
    }

    public function test_holiday_management_page_is_removed_without_deleting_holiday_data(): void
    {
        $holiday = Holiday::create([
            'date' => '2026-12-25',
            'name' => 'Hari Libur Sekolah',
        ]);

        $this->get('/admin/holidays')->assertNotFound();

        $this->assertDatabaseHas('holidays', [
            'date' => $holiday->date,
            'name' => 'Hari Libur Sekolah',
        ]);
    }

    public function test_secretary_cannot_access_admin_panel(): void
    {
        $secretary = User::create([
            'name' => 'Secretary Test',
            'email' => 'sec_test@test.com',
            'password' => bcrypt('password'),
            'role' => 'secretary',
            'is_active' => true,
        ]);

        $response = $this->actingAs($secretary)->get('/admin');
        $response->assertStatus(403);
    }

    public function test_inactive_admin_cannot_access_admin_panel(): void
    {
        $inactiveAdmin = User::create([
            'name' => 'Inactive Admin',
            'email' => 'inactive_admin@test.com',
            'password' => bcrypt('password'),
            'role' => 'admin',
            'is_active' => false,
        ]);

        $response = $this->actingAs($inactiveAdmin)->get('/admin');
        $response->assertStatus(403);
    }

    public function test_secretary_query_includes_latest_audit_activity(): void
    {
        $secretary = User::create([
            'name' => 'Secretary Activity Test',
            'nis' => '20260001',
            'password' => bcrypt('password'),
            'role' => 'secretary',
            'is_active' => true,
        ]);
        $olderActivity = now()->subHour();
        $latestActivity = now();

        AuditLog::create([
            'actor_id' => $secretary->id,
            'action' => 'login',
            'table_name' => 'users',
            'record_id' => (string) $secretary->id,
            'created_at' => $olderActivity,
        ]);
        AuditLog::create([
            'actor_id' => $secretary->id,
            'action' => 'change_password',
            'table_name' => 'users',
            'record_id' => (string) $secretary->id,
            'created_at' => $latestActivity,
        ]);

        $record = SecretaryResource::getEloquentQuery()->findOrFail($secretary->id);

        $this->assertSame($latestActivity->format('Y-m-d H:i:s'), $record->latest_activity_at);
        $this->assertCount(2, $record->auditLogs);
    }
}
