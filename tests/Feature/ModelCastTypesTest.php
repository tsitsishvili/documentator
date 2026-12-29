<?php

declare(strict_types=1);

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Route;
use Tsitsishvili\Documentator\Attributes\UsesModel;
use Tsitsishvili\Documentator\Documentator;

enum ParcelPriority: int
{
    case Standard = 1;
    case Express = 2;
    case Overnight = 3;
}

enum ParcelStatus: string
{
    case Pending = 'pending';
    case Shipped = 'shipped';
}

/**
 * @property string|null $notes
 * @property string|null $insured_value
 * @property Carbon|null $shipped_at
 * @property ParcelPriority|null $upgrade
 */
class Parcel extends Model
{
    // A fixed format keeps the date casts off the database connection.
    protected $dateFormat = 'Y-m-d H:i:s';

    protected $casts = [
        'priority' => ParcelPriority::class,
        'status' => ParcelStatus::class,
        'total' => 'decimal:2',
        'weight' => 'float',
        'scanned_at' => 'timestamp',
        'insured_value' => 'decimal:2',
        'shipped_at' => 'datetime',
        'upgrade' => ParcelPriority::class,
    ];

    public static function sample(): self
    {
        return (new self)->setRawAttributes([
            'priority' => 2,
            'status' => 'shipped',
            'total' => '50',
            'weight' => '1.5',
            'scanned_at' => '2026-01-02 03:04:05',
            'notes' => null,
            'insured_value' => null,
            'shipped_at' => null,
            'upgrade' => 3,
        ]);
    }
}

#[UsesModel(Parcel::class)]
class ParcelResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'priority' => $this->priority,
            'status' => $this->status,
            'total' => $this->total,
            'weight' => $this->weight,
            'scanned_at' => $this->scanned_at,
            'notes' => $this->notes,
            'insured_value' => $this->insured_value,
            'shipped_at' => $this->shipped_at,
            'upgrade' => $this->upgrade,
        ];
    }
}

class ParcelController
{
    public function show(): ParcelResource
    {
        return new ParcelResource(Parcel::sample());
    }

    public function model(): Parcel
    {
        return Parcel::sample();
    }
}

function parcelResourceSchema(): array
{
    Route::get('api/parcels/{parcel}', [ParcelController::class, 'show']);

    return app(Documentator::class)->toOpenApi()['paths']['/api/parcels/{parcel}']['get']['responses']['200']['content']['application/json']['schema']['properties']['data'];
}

function parcelModelProps(): array
{
    Route::get('api/parcel-models/{parcel}', [ParcelController::class, 'model']);

    return app(Documentator::class)->toOpenApi()['paths']['/api/parcel-models/{parcel}']['get']['responses']['200']['content']['application/json']['schema']['properties'];
}

it('types an enum cast by its backing type', function () {
    $props = parcelResourceSchema()['properties'];

    expect($props['priority'])->toBe(['type' => 'integer', 'enum' => [1, 2, 3]])
        ->and($props['status'])->toBe(['type' => 'string', 'enum' => ['pending', 'shipped']]);
});

it('types a decimal cast as the string Laravel serializes', function () {
    $props = parcelResourceSchema()['properties'];

    expect($props['total'])->toBe(['type' => 'string'])
        ->and($props['weight'])->toBe(['type' => 'number']);
});

it('types a timestamp cast as the integer Laravel serializes', function () {
    expect(parcelResourceSchema()['properties']['scanned_at'])->toBe(['type' => 'integer']);
});

it('honours the nullability a model @property tag declares for an uncast field', function () {
    $schema = parcelResourceSchema();

    expect($schema['properties']['notes'])->toBe(['type' => ['string', 'null']])
        // Nullable is not optional: the key is always sent.
        ->and($schema['required'])->toContain('notes');
});

it('keeps the nullability a model @property tag declares when the field is also cast', function () {
    $props = parcelResourceSchema()['properties'];

    expect($props['insured_value'])->toBe(['type' => ['string', 'null']])
        ->and($props['shipped_at'])->toBe(['type' => ['string', 'null'], 'format' => 'date-time'])
        ->and($props['upgrade']['type'])->toBe(['integer', 'null'])
        ->and($props['total'])->toBe(['type' => 'string'])
        ->and($props['priority']['type'])->toBe('integer');
});

it('types the casts of a directly returned model the same way', function () {
    $props = parcelModelProps();

    expect($props['priority'])->toBe(['type' => 'integer', 'enum' => [1, 2, 3]])
        ->and($props['status'])->toBe(['type' => 'string', 'enum' => ['pending', 'shipped']])
        ->and($props['total'])->toBe(['type' => 'string'])
        ->and($props['weight'])->toBe(['type' => 'number'])
        ->and($props['scanned_at'])->toBe(['type' => 'integer'])
        ->and($props['notes'])->toBe(['type' => ['string', 'null']])
        ->and($props['insured_value'])->toBe(['type' => ['string', 'null']])
        ->and($props['shipped_at'])->toBe(['type' => ['string', 'null'], 'format' => 'date-time']);
});

it('documents cast fields in a shape the serialized model satisfies', function () {
    Route::get('api/parcels/{parcel}', [ParcelController::class, 'show']);
    Route::get('api/parcel-models/{parcel}', [ParcelController::class, 'model']);

    $expected = [
        'priority' => 2,
        'status' => 'shipped',
        'total' => '50.00',
        'weight' => 1.5,
        'scanned_at' => 1767323045,
        'notes' => null,
        'insured_value' => null,
        'shipped_at' => null,
        'upgrade' => 3,
    ];

    $this->getJson('/api/parcels/1')
        ->assertOk()
        ->assertExactJson(['data' => $expected])
        ->assertMatchesDocumentation();

    $this->getJson('/api/parcel-models/1')
        ->assertOk()
        ->assertExactJson($expected)
        ->assertMatchesDocumentation();
});
