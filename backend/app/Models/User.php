<?php

namespace App\Models;

use Illuminate\Contracts\Auth\Authenticatable as AuthenticatableContract;
use Illuminate\Auth\Authenticatable;
use PHPOpenSourceSaver\JWTAuth\Contracts\JWTSubject;

/**
 * AuraPilates User Model
 *
 * A Firestore-backed user model that implements JWTSubject
 * for JWT authentication without Eloquent/database dependencies.
 *
 * @property string $id
 * @property string $name
 * @property string $email
 * @property string $phone
 * @property string $password
 * @property string $role
 * @property int    $credits
 * @property string $created_at
 * @property string $updated_at
 */
class User implements AuthenticatableContract, JWTSubject
{
    use Authenticatable;

    /**
     * The user's Firestore document ID.
     *
     * @var string
     */
    public string $id;

    /**
     * The user's display name.
     *
     * @var string
     */
    public string $name;

    /**
     * The user's email address.
     *
     * @var string|null
     */
    public ?string $email;

    /**
     * The user's phone number.
     *
     * @var string|null
     */
    public ?string $phone;

    /**
     * The user's hashed password.
     *
     * @var string|null
     */
    protected ?string $password;

    /**
     * The user's role (client, trainer, admin).
     *
     * @var string
     */
    public string $role;

    /**
     * The user's session credits.
     *
     * @var int
     */
    public int $credits;

    /**
     * The user's batch/group assignment.
     *
     * @var string|null
     */
    public ?string $batch;

    /**
     * Timestamp of when the user was created.
     *
     * @var string|null
     */
    public ?string $created_at;

    /**
     * Timestamp of when the user was last updated.
     *
     * @var string|null
     */
    public ?string $updated_at;

    /**
     * The remember token field (unused with JWT but required by interface).
     *
     * @var string|null
     */
    protected ?string $rememberToken = null;

    /**
     * Create a new User instance from Firestore data.
     *
     * @param array $attributes
     */
    public function __construct(array $attributes = [])
    {
        $this->id = $attributes['id'] ?? '';
        $this->name = $attributes['name'] ?? '';
        $this->email = $attributes['email'] ?? null;
        $this->phone = $attributes['phone'] ?? null;
        $this->password = $attributes['password'] ?? null;
        $this->role = $attributes['role'] ?? 'client';
        $this->credits = (int) ($attributes['credits'] ?? 0);
        $this->batch = $attributes['batch'] ?? null;
        $this->created_at = $attributes['created_at'] ?? null;
        $this->updated_at = $attributes['updated_at'] ?? null;
    }

    /**
     * Get the identifier that will be stored in the JWT subject claim.
     *
     * @return string
     */
    public function getJWTIdentifier(): string
    {
        return $this->id;
    }

    /**
     * Return custom claims to be added to the JWT payload.
     *
     * @return array
     */
    public function getJWTCustomClaims(): array
    {
        return [
            'role' => $this->role,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
        ];
    }

    /**
     * Get the name of the unique identifier for the user.
     *
     * @return string
     */
    public function getAuthIdentifierName(): string
    {
        return 'id';
    }

    /**
     * Get the unique identifier for the user.
     *
     * @return string
     */
    public function getAuthIdentifier(): string
    {
        return $this->id;
    }

    /**
     * Get the password for the user.
     *
     * @return string|null
     */
    public function getAuthPassword(): ?string
    {
        return $this->password;
    }

    /**
     * Get the name of the password attribute.
     *
     * @return string
     */
    public function getAuthPasswordName(): string
    {
        return 'password';
    }

    /**
     * Get the remember token value.
     *
     * @return string|null
     */
    public function getRememberToken(): ?string
    {
        return $this->rememberToken;
    }

    /**
     * Set the remember token value.
     *
     * @param string|null $value
     * @return void
     */
    public function setRememberToken($value): void
    {
        $this->rememberToken = $value;
    }

    /**
     * Get the column name for the remember token.
     *
     * @return string
     */
    public function getRememberTokenName(): string
    {
        return 'remember_token';
    }

    /**
     * Convert the user model to an array representation.
     *
     * @return array
     */
    public function toArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $this->role,
            'credits' => $this->credits,
            'batch' => $this->batch,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
