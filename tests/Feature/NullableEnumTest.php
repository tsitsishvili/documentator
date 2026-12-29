<?php

declare(strict_types=1);

use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\Rule;
use Spatie\LaravelData\Data;
use Tsitsishvili\Documentator\Attributes\OperationId;
use Tsitsishvili\Documentator\Attributes\UsesModel;
use Tsitsishvili\Documentator\Documentator;
use Tsitsishvili\Documentator\Support\OpenApiValidator;
use Tsitsishvili\Documentator\TypeScript\TypeScriptClientGenerator;

enum TicketLevel: int
{
    case Low = 1;
    case High = 2;
}

enum TicketState: string
{
    case Draft = 'draft';
    case Live = 'live';
}

class TicketData extends Data
{
    public function __construct(
        public TicketState $state,
        public ?TicketState $previous = null,
        public ?TicketLevel $level = null,
    ) {}
}

class TicketRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'state' => ['required', Rule::enum(TicketState::class)],
            'previous' => ['nullable', Rule::enum(TicketState::class)],
            'size' => ['nullable', 'in:s,m,l'],
        ];
    }
}

/**
 * @property TicketLevel|null $level
 */
class Ticket extends Model
{
    protected $casts = [
        'level' => TicketLevel::class,
        'state' => TicketState::class,
    ];
}

#[UsesModel(Ticket::class)]
class TicketResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'level' => $this->level,
            'state' => $this->state,
        ];
    }
}

class TicketController
{
    public function store(TicketData $data): TicketData
    {
        return $data;
    }

    public function update(TicketRequest $request): void
    {
        //
    }

    #[OperationId('showTicket')]
    public function show(): TicketResource
    {
        return new TicketResource((new Ticket)->setRawAttributes(['level' => null, 'state' => 'live']));
    }

    public function data(): TicketData
    {
        return new TicketData(TicketState::Live);
    }
}

it('lists null among the values of a nullable Data enum', function () {
    Route::post('api/tickets', [TicketController::class, 'store']);

    $spec = app(Documentator::class)->toOpenApi();
    $operation = $spec['paths']['/api/tickets']['post'];
    $request = $operation['requestBody']['content']['application/json']['schema']['properties'];
    $response = $operation['responses']['201']['content']['application/json']['schema']['properties'];

    foreach ([$request, $response] as $properties) {
        expect($properties['previous'])->toBe(['type' => ['string', 'null'], 'enum' => ['draft', 'live', null]])
            ->and($properties['level'])->toBe(['type' => ['integer', 'null'], 'enum' => [1, 2, null]])
            ->and($properties['state'])->toBe(['type' => 'string', 'enum' => ['draft', 'live']]);
    }

    expect(OpenApiValidator::validate($spec))->toBe([]);
});

it('lists null among the values of a nullable enum validation rule', function () {
    Route::put('api/tickets/{ticket}', [TicketController::class, 'update']);

    $properties = app(Documentator::class)->toOpenApi()['paths']['/api/tickets/{ticket}']['put']['requestBody']['content']['application/json']['schema']['properties'];

    expect($properties['previous'])->toMatchArray(['type' => ['string', 'null'], 'enum' => ['draft', 'live', null]])
        ->and($properties['size'])->toMatchArray(['type' => ['string', 'null'], 'enum' => ['s', 'm', 'l', null]])
        ->and($properties['state']['enum'])->toBe(['draft', 'live']);
});

it('lists null among the values of an enum cast with a nullable @property', function () {
    Route::get('api/tickets/{ticket}', [TicketController::class, 'show']);

    $properties = app(Documentator::class)->toOpenApi()['paths']['/api/tickets/{ticket}']['get']['responses']['200']['content']['application/json']['schema']['properties']['data']['properties'];

    expect($properties['level'])->toBe(['type' => ['integer', 'null'], 'enum' => [1, 2, null]])
        ->and($properties['state'])->toBe(['type' => 'string', 'enum' => ['draft', 'live']]);
});

it('keeps null in a nullable enum when targeting OpenAPI 3.1', function () {
    Route::post('api/tickets', [TicketController::class, 'store']);

    $spec = app(Documentator::class)->toOpenApi('3.1');
    $properties = $spec['paths']['/api/tickets']['post']['responses']['201']['content']['application/json']['schema']['properties'];

    expect($properties['previous'])->toBe(['type' => ['string', 'null'], 'enum' => ['draft', 'live', null]])
        ->and(OpenApiValidator::validate($spec))->toBe([]);
});

it('accepts a null response value for a nullable enum', function () {
    Route::get('api/tickets/{ticket}', [TicketController::class, 'show']);
    Route::get('api/ticket-data', [TicketController::class, 'data']);

    $this->getJson('/api/tickets/1')
        ->assertOk()
        ->assertExactJson(['data' => ['level' => null, 'state' => 'live']])
        ->assertMatchesDocumentation();

    $this->getJson('/api/ticket-data')
        ->assertOk()
        ->assertExactJson(['state' => 'live', 'previous' => null, 'level' => null])
        ->assertMatchesDocumentation();
});

it('types a nullable enum as a union with null in the TypeScript client', function () {
    Route::get('api/tickets/{ticket}', [TicketController::class, 'show']);

    $source = app(TypeScriptClientGenerator::class)->generate(app(Documentator::class)->toOpenApi());

    expect($source)->toContain('level: 1 | 2 | null;')
        ->and($source)->toContain('state: "draft" | "live";');
});
