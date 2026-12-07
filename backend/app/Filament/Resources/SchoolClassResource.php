<?php

namespace App\Filament\Resources;

use App\Filament\Resources\SchoolClassResource\Pages;
use App\Filament\Resources\SchoolClassResource\RelationManagers\SecretariesRelationManager;
use App\Models\Major;
use App\Models\SchoolClass;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

class SchoolClassResource extends Resource
{
    protected static ?string $model = SchoolClass::class;
    protected static ?string $navigationIcon = 'heroicon-o-academic-cap';
    protected static ?string $navigationGroup = 'Data Master';
    protected static ?string $navigationLabel = 'Kelas';
    protected static ?string $modelLabel = 'Kelas';
    protected static ?string $pluralModelLabel = 'Kelas';
    protected static ?int $navigationSort = 1;

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\TextInput::make('name')
                    ->label('Nama Kelas')
                    ->placeholder('Misal: XI PPLG 1')
                    ->required()
                    ->maxLength(50),
                Forms\Components\Select::make('major')
                    ->label('Jurusan')
                    ->options(fn (): array => Major::query()->orderBy('name')->pluck('name', 'name')->all())
                    ->createOptionForm([
                        Forms\Components\TextInput::make('name')
                            ->label('Nama Jurusan')
                            ->placeholder('Misal: PPLG')
                            ->required()
                            ->unique(table: Major::class, column: 'name')
                            ->maxLength(50),
                    ])
                    ->createOptionModalHeading('Tambah jurusan baru')
                    ->createOptionAction(fn (Forms\Components\Actions\Action $action) => $action
                        ->label('Tambah jurusan baru'))
                    ->createOptionUsing(fn (array $data): string => Major::create([
                        'name' => trim($data['name']),
                    ])->name)
                    ->searchable()
                    ->preload()
                    ->required()
                    ->placeholder('Pilih jurusan')
                    ->helperText('Tambah dan kelola pilihan jurusan di menu Kelola Jurusan.'),
                Forms\Components\TextInput::make('academic_year')
                    ->label('Tahun Ajaran')
                    ->placeholder('Misal: 2026/2027')
                    ->default('2026/2027')
                    ->required()
                    ->maxLength(20),
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('name')
                    ->label('Nama Kelas')
                    ->searchable()
                    ->sortable(),
                Tables\Columns\TextColumn::make('major')
                    ->label('Jurusan')
                    ->searchable()
                    ->sortable()
                    ->badge()
                    ->color('primary'),
                Tables\Columns\TextColumn::make('academic_year')
                    ->label('Tahun Ajaran')
                    ->sortable(),
                Tables\Columns\TextColumn::make('secretaries_count')
                    ->label('Jumlah Sekretaris')
                    ->counts('secretaries')
                    ->badge()
                    ->color('primary'),
                Tables\Columns\TextColumn::make('created_at')
                    ->label('Dibuat')
                    ->dateTime('d M Y')
                    ->toggleable(isToggledHiddenByDefault: true),
            ])
            ->filters([
                //
            ])
            ->actions([
                Tables\Actions\EditAction::make(),
                Tables\Actions\DeleteAction::make(),
            ])
            ->bulkActions([
                Tables\Actions\BulkActionGroup::make([
                    Tables\Actions\DeleteBulkAction::make(),
                ]),
            ]);
    }

    public static function getRelations(): array
    {
        return [
            SecretariesRelationManager::class,
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListSchoolClasses::route('/'),
            'create' => Pages\CreateSchoolClass::route('/create'),
            'edit' => Pages\EditSchoolClass::route('/{record}/edit'),
        ];
    }
}

