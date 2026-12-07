<?php

namespace App\Filament\Resources\MajorResource\Pages;

use App\Filament\Resources\MajorResource;
use App\Models\SchoolClass;
use Filament\Actions;
use Filament\Resources\Pages\EditRecord;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class EditMajor extends EditRecord
{
    protected static string $resource = MajorResource::class;

    protected function handleRecordUpdate(Model $record, array $data): Model
    {
        return DB::transaction(function () use ($record, $data): Model {
            $oldName = $record->name;
            $record->update($data);

            if ($oldName !== $record->name) {
                SchoolClass::query()
                    ->where('major', $oldName)
                    ->update(['major' => $record->name]);
            }

            return $record;
        });
    }

    protected function getHeaderActions(): array
    {
        return [
            Actions\DeleteAction::make()
                ->disabled(fn (): bool => $this->record->classes()->exists())
                ->tooltip(fn (): ?string => $this->record->classes()->exists()
                    ? 'Jurusan masih digunakan oleh kelas.'
                    : null),
        ];
    }
}
