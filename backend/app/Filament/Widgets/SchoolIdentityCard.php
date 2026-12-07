<?php

namespace App\Filament\Widgets;

use Filament\Widgets\Widget;

class SchoolIdentityCard extends Widget
{
    protected static string $view = 'filament.widgets.school-identity-card';

    protected int | string | array $columnSpan = 'full';
}
