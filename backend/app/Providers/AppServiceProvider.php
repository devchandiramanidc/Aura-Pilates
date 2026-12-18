<?php

namespace App\Providers;

use App\Services\FirestoreService;
use App\Models\User;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\Auth;

/**
 * AuraPilates Application Service Provider
 *
 * Registers application-wide services, bindings, and the
 * custom Firestore-based user provider for JWT authentication.
 */
class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     *
     * @return void
     */
    public function register(): void
    {
        // Bind FirestoreService as a singleton
        $this->app->singleton(FirestoreService::class, function ($app) {
            return new FirestoreService();
        });

        // Bind WhatsAppService as a singleton
        $this->app->singleton(\App\Services\WhatsAppService::class, function ($app) {
            return new \App\Services\WhatsAppService($app->make(FirestoreService::class));
        });

        // Bind EmailService as a singleton
        $this->app->singleton(\App\Services\EmailService::class, function ($app) {
            return new \App\Services\EmailService($app->make(FirestoreService::class));
        });

        // Bind RazorpayService as a singleton
        $this->app->singleton(\App\Services\RazorpayService::class, function ($app) {
            return new \App\Services\RazorpayService();
        });
    }

    /**
     * Bootstrap any application services.
     *
     * @return void
     */
    public function boot(): void
    {
        // Register the custom Firestore user provider
        Auth::provider('firestore', function ($app, array $config) {
            return new FirestoreUserProvider($app->make(FirestoreService::class));
        });
    }
}

/**
 * Firestore User Provider
 *
 * Custom user provider that retrieves users from Firestore
 * instead of a traditional SQL database.
 */
class FirestoreUserProvider implements \Illuminate\Contracts\Auth\UserProvider
{
    /**
     * The Firestore service instance.
     *
     * @var FirestoreService
     */
    protected FirestoreService $firestoreService;

    /**
     * Create a new FirestoreUserProvider instance.
     *
     * @param FirestoreService $firestoreService
     */
    public function __construct(FirestoreService $firestoreService)
    {
        $this->firestoreService = $firestoreService;
    }

    /**
     * Retrieve a user by their unique identifier.
     *
     * @param mixed $identifier
     * @return \Illuminate\Contracts\Auth\Authenticatable|null
     */
    public function retrieveById($identifier): ?\Illuminate\Contracts\Auth\Authenticatable
    {
        $userData = $this->firestoreService->getDocument('users', $identifier);

        if (!$userData) {
            return null;
        }

        $userData['id'] = $identifier;
        return new User($userData);
    }

    /**
     * Retrieve a user by their unique identifier and remember token.
     *
     * @param mixed  $identifier
     * @param string $token
     * @return \Illuminate\Contracts\Auth\Authenticatable|null
     */
    public function retrieveByToken($identifier, $token): ?\Illuminate\Contracts\Auth\Authenticatable
    {
        return null; // Not used with JWT
    }

    /**
     * Update the remember token for the given user.
     *
     * @param \Illuminate\Contracts\Auth\Authenticatable $user
     * @param string $token
     * @return void
     */
    public function updateRememberToken(\Illuminate\Contracts\Auth\Authenticatable $user, $token): void
    {
        // Not used with JWT
    }

    /**
     * Retrieve a user by the given credentials.
     *
     * @param array $credentials
     * @return \Illuminate\Contracts\Auth\Authenticatable|null
     */
    public function retrieveByCredentials(array $credentials): ?\Illuminate\Contracts\Auth\Authenticatable
    {
        if (empty($credentials)) {
            return null;
        }

        // Remove password from query fields
        $query = array_filter($credentials, function ($key) {
            return $key !== 'password';
        }, ARRAY_FILTER_USE_KEY);

        // Build Firestore where conditions
        $whereConditions = [];
        foreach ($query as $field => $value) {
            $whereConditions[] = [$field, '=', $value];
        }

        if (empty($whereConditions)) {
            return null;
        }

        $results = $this->firestoreService->query('users', $whereConditions);

        if (empty($results)) {
            return null;
        }

        $user = $results[0];
        return new User($user);
    }

    /**
     * Validate a user against the given credentials.
     *
     * @param \Illuminate\Contracts\Auth\Authenticatable $user
     * @param array $credentials
     * @return bool
     */
    public function validateCredentials(\Illuminate\Contracts\Auth\Authenticatable $user, array $credentials): bool
    {
        if (!isset($credentials['password'])) {
            return false;
        }

        return \Illuminate\Support\Facades\Hash::check(
            $credentials['password'],
            $user->getAuthPassword()
        );
    }

    /**
     * Rehash the user's password if required.
     *
     * @param \Illuminate\Contracts\Auth\Authenticatable $user
     * @param array $credentials
     * @param bool $force
     * @return void
     */
    public function rehashPasswordIfRequired(\Illuminate\Contracts\Auth\Authenticatable $user, array $credentials, bool $force = false): void
    {
        // Not implemented for Firestore
    }
}
