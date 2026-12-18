<?php

/**
 * AuraPilates - Firebase Configuration
 *
 * Configuration for kreait/laravel-firebase package.
 */

return [

    /*
    |--------------------------------------------------------------------------
    | Firebase Credentials
    |--------------------------------------------------------------------------
    |
    | Path to the Firebase service account credentials JSON file.
    | This can be an absolute path or relative to the base path.
    |
    */
    'credentials' => [
        'file' => (env('FIREBASE_CREDENTIALS') && file_exists(base_path(env('FIREBASE_CREDENTIALS'))))
            ? base_path(env('FIREBASE_CREDENTIALS'))
            : (file_exists(base_path('firebase-credentials.json')) ? base_path('firebase-credentials.json') : null),
    ],

    /*
    |--------------------------------------------------------------------------
    | Firebase Project ID
    |--------------------------------------------------------------------------
    */
    'project_id' => env('FIREBASE_PROJECT_ID'),

    /*
    |--------------------------------------------------------------------------
    | Firebase Database URL
    |--------------------------------------------------------------------------
    */
    'database' => [
        'url' => env('FIREBASE_DATABASE_URL'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Firebase Storage Bucket
    |--------------------------------------------------------------------------
    */
    'storage' => [
        'default_bucket' => env('FIREBASE_STORAGE_BUCKET'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Firebase Cache Store
    |--------------------------------------------------------------------------
    */
    'cache_store' => env('FIREBASE_CACHE_STORE', 'file'),

    /*
    |--------------------------------------------------------------------------
    | Firebase Logging
    |--------------------------------------------------------------------------
    */
    'logging' => [
        'http_log_channel' => env('FIREBASE_HTTP_LOG_CHANNEL'),
        'http_debug_log_channel' => env('FIREBASE_HTTP_DEBUG_LOG_CHANNEL'),
    ],
];
