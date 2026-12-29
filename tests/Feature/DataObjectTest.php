<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Spatie\LaravelData\Attributes\MapInputName;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Lazy;
use Spatie\LaravelData\Optional;
use Tsitsishvili\Documentator\Attributes\Callback;
use Tsitsishvili\Documentator\Attributes\Response;
use Tsitsishvili\Documentator\Attributes\Webhook;
use Tsitsishvili\Documentator\Documentator;
use Tsitsishvili\Documentator\Support\OpenApiValidator;

enum DataStatus: string
{
    case Active = 'active';
    case Inactive = 'inactive';
}

class AddressData extends Data
{
    public function __construct(
        public string $city,
        public string $zip,
    ) {}
}

class CreateUserData extends Data
{
    public function __construct(
        public string $name,
        public DataStatus $status,
        public ?int $age = null,
        public ?AddressData $address = null,
    ) {}
}

class UserData extends Data
{
    public function __construct(
        public int $id,
        public string $name,
    ) {}
}

class MappedUserData extends Data
{
    public function __construct(
        #[MapInputName('first_name')]
        #[MapOutputName('display_name')]
        public string $name,
        public string|Optional $nickname,
        public string|Lazy $biography,
    ) {}
}

class DocumentedData extends Data
{
    /**
     * Internal reference shown on invoices.
     */
    public string $reference = '';

    public function __construct(
        /**
         * HTTPS URL that receives the callback.
         * Its host must be allowed.
         */
        public ?string $callback_url = null,
        /** Free text shown to the courier. */
        public ?string $notes = null,
        /**
         * Either a/b or c/d.
         **/
        public ?string $route = null,
        public ?string $undocumented = null,
    ) {}
}

class DataObjectController
{
    public function store(CreateUserData $data): UserData
    {
        return new UserData(1, 'Ada');
    }

    public function search(CreateUserData $data): void
    {
        //
    }

    public function mapped(MappedUserData $data): MappedUserData
    {
        return $data;
    }

    public function documented(DocumentedData $data): DocumentedData
    {
        return $data;
    }
}

class DataResourceAttributeController
{
    public function returned(): CreateUserData
    {
        return new CreateUserData('Ada', DataStatus::Active);
    }

    #[Response(200, resource: CreateUserData::class)]
    #[Callback(name: 'userCreated', expression: '{$request.query.callback_url}', resource: CreateUserData::class)]
    #[Webhook(name: 'user.created', resource: CreateUserData::class)]
    public function attributed(): void
    {
        //
    }

    #[Response(200, resource: UserData::class, collection: true)]
    public function listed(): void
    {
        //
    }

    #[Response(200, resource: UserData::class, paginated: true)]
    public function paged(): void
    {
        //
    }
}

it('infers body params and a response schema from Data objects', function () {
    Route::post('api/data-users', [DataObjectController::class, 'store']);

    $op = app(Documentator::class)->toOpenApi()['paths']['/api/data-users']['post'];
    $body = $op['requestBody']['content']['application/json']['schema'];
    $props = $body['properties'];

    expect($props['name']['type'])->toBe('string')
        ->and($props['status']['enum'])->toBe(['active', 'inactive'])
        ->and($props['age'])->toMatchArray(['type' => ['integer', 'null']])
        ->and($props['address']['type'])->toBe(['object', 'null'])
        ->and($props['address']['properties']['city']['type'])->toBe('string')
        ->and($body['required'])->toContain('name', 'status')
        ->and($body['required'])->not->toContain('age');

    // POST returning a Data object -> 201 with the Data's shape.
    $response = $op['responses']['201']['content']['application/json']['schema'];
    expect($response['properties']['id']['type'])->toBe('integer')
        ->and($response['properties']['name']['type'])->toBe('string');
});

it('routes Data params to the query string on GET', function () {
    Route::get('api/data-users', [DataObjectController::class, 'search']);

    $op = app(Documentator::class)->toOpenApi()['paths']['/api/data-users']['get'];
    $byName = collect($op['parameters'])->keyBy('name');

    expect($op)->not->toHaveKey('requestBody')
        ->and($byName)->toHaveKeys(['name', 'status'])
        ->and($byName['status']['in'])->toBe('query');
});

it('honors Data input/output names and optional or lazy properties', function () {
    Route::post('api/mapped-data-users', [DataObjectController::class, 'mapped']);

    $operation = app(Documentator::class)->toOpenApi()['paths']['/api/mapped-data-users']['post'];
    $request = $operation['requestBody']['content']['application/json']['schema'];
    $response = $operation['responses']['201']['content']['application/json']['schema'];

    expect($request['properties'])->toHaveKeys(['first_name', 'nickname', 'biography'])
        ->and($request['properties'])->not->toHaveKey('name')
        ->and($request['required'])->toBe(['first_name'])
        ->and($response['properties'])->toHaveKeys(['display_name', 'nickname', 'biography'])
        ->and($response['properties'])->not->toHaveKey('name')
        ->and($response['required'])->toBe(['display_name']);
});

it('reads a Data property description from one-line and multi-line docblocks', function () {
    Route::post('api/documented-data', [DataObjectController::class, 'documented']);

    $operation = app(Documentator::class)->toOpenApi()['paths']['/api/documented-data']['post'];
    $request = $operation['requestBody']['content']['application/json']['schema']['properties'];
    $response = $operation['responses']['201']['content']['application/json']['schema']['properties'];

    foreach ([$request, $response] as $properties) {
        expect($properties['callback_url']['description'])->toBe("HTTPS URL that receives the callback.\nIts host must be allowed.")
            ->and($properties['notes']['description'])->toBe('Free text shown to the courier.')
            ->and($properties['route']['description'])->toBe('Either a/b or c/d.')
            ->and($properties['reference']['description'])->toBe('Internal reference shown on invoices.')
            ->and($properties['undocumented'])->not->toHaveKey('description');
    }
});

it('documents a Data class given as resource: like the same Data return type', function () {
    Route::get('api/data-returned', [DataResourceAttributeController::class, 'returned']);
    Route::get('api/data-attributed', [DataResourceAttributeController::class, 'attributed']);

    $spec = app(Documentator::class)->toOpenApi();
    $returned = $spec['paths']['/api/data-returned']['get']['responses']['200']['content']['application/json']['schema'];
    $operation = $spec['paths']['/api/data-attributed']['get'];

    expect($returned['properties'])->toHaveKeys(['name', 'status', 'age', 'address'])
        ->and($operation['responses']['200']['content']['application/json']['schema'])->toBe($returned)
        ->and($operation['callbacks']['userCreated']['{$request.query.callback_url}']['post']['requestBody']['content']['application/json']['schema'])->toBe($returned)
        ->and($spec['webhooks']['user.created']['post']['requestBody']['content']['application/json']['schema'])->toBe($returned)
        ->and(OpenApiValidator::validate($spec))->toBe([]);
});

it('uses a Data class given as resource: as the item of a collection or paginated response', function () {
    Route::get('api/data-listed', [DataResourceAttributeController::class, 'listed']);
    Route::get('api/data-paged', [DataResourceAttributeController::class, 'paged']);

    $paths = app(Documentator::class)->toOpenApi()['paths'];
    $listed = $paths['/api/data-listed']['get']['responses']['200']['content']['application/json']['schema'];
    $paged = $paths['/api/data-paged']['get']['responses']['200']['content']['application/json']['schema'];
    $item = [
        'type' => 'object',
        'properties' => ['id' => ['type' => 'integer'], 'name' => ['type' => 'string']],
        'required' => ['id', 'name'],
    ];

    expect($listed['properties']['data'])->toBe(['type' => 'array', 'items' => $item])
        ->and($paged['properties']['data'])->toBe(['type' => 'array', 'items' => $item])
        ->and($paged['properties']['meta']['properties']['total']['type'])->toBe('integer');
});
