<?php

namespace App\Services;

use Ramsey\Uuid\Uuid;
use Illuminate\Support\Facades\Log;

/**
 * AuraPilates Firestore Service
 *
 * Provides NoSQL CRUD and query operations for all studio collections:
 * - users, sessions, bookings, medical_records, payments, events, otp_codes, whatsapp_logs, email_logs
 *
 * Uses per-request in-memory HashMap caching for O(1) document lookups,
 * zero duplicate disk/network reads within a request, and batch writes.
 */
class FirestoreService
{
    protected $firestore = null;
    protected bool $useLocal = false;
    protected string $storagePath;

    /**
     * Request-scoped in-memory HashMap cache: [collection => [id => docArray]]
     */
    protected array $memoryCache = [];

    public function __construct()
    {
        $this->storagePath = storage_path('app/firestore');

        if (!is_dir($this->storagePath)) {
            @mkdir($this->storagePath, 0755, true);
        }

        if (app()->bound('firebase.manager') && class_exists('Google\Cloud\Firestore\FirestoreClient')) {
            try {
                $firebase = app('firebase.manager');
                $this->firestore = $firebase->project()->firestore()->database();
                $this->useLocal = false;
            } catch (\Throwable $e) {
                Log::info("Firestore live client unavailable ({$e->getMessage()}), utilizing local storage engine.");
                $this->useLocal = true;
            }
        } else {
            $this->useLocal = true;
        }
    }

    /**
     * Return collection as an associative HashMap keyed by document ID (O(1) lookups).
     */
    public function getCollectionMap(string $collection): array
    {
        if (!$this->useLocal && $this->firestore) {
            if (isset($this->memoryCache[$collection])) {
                return $this->memoryCache[$collection];
            }
            try {
                $documents = $this->firestore->collection($collection)->documents();
                $map = [];
                foreach ($documents as $doc) {
                    if ($doc->exists()) {
                        $data = $doc->data();
                        $data['id'] = $doc->id();
                        $map[$data['id']] = $data;
                    }
                }
                $this->memoryCache[$collection] = $map;
                return $map;
            } catch (\Throwable $e) {
                Log::warning("Firestore getCollectionMap live error, reading local: " . $e->getMessage());
            }
        }

        return $this->loadLocalCollection($collection);
    }

    /**
     * Get all documents from a collection as a list.
     */
    public function getCollection(string $collection): array
    {
        return array_values($this->getCollectionMap($collection));
    }

    /**
     * Get single document by ID in O(1) time.
     */
    public function getDocument(string $collection, string $id): ?array
    {
        if ($this->useLocal || isset($this->memoryCache[$collection])) {
            $items = $this->loadLocalCollection($collection);
            return $items[$id] ?? null;
        }

        if ($this->firestore) {
            try {
                $snapshot = $this->firestore->collection($collection)->document($id)->snapshot();
                if ($snapshot->exists()) {
                    $data = $snapshot->data();
                    $data['id'] = $snapshot->id();
                    return $data;
                }
                return null;
            } catch (\Throwable $e) {
                Log::warning("Firestore getDocument live error, reading local: " . $e->getMessage());
            }
        }

        $items = $this->loadLocalCollection($collection);
        return $items[$id] ?? null;
    }

    /**
     * Create document with auto-generated UUID.
     */
    public function createDocument(string $collection, array $data): array
    {
        $id = Uuid::uuid4()->toString();
        return $this->createDocumentWithId($collection, $id, $data);
    }

    /**
     * Batch create multiple documents in a single disk write (avoids O(N^2) rewrites).
     */
    public function batchCreateDocuments(string $collection, array $records): array
    {
        if (empty($records)) {
            return [];
        }

        $now = now()->toIso8601String();
        $created = [];

        if ($this->useLocal) {
            $items = $this->loadLocalCollection($collection);
            foreach ($records as $data) {
                $id = $data['id'] ?? Uuid::uuid4()->toString();
                $data['id'] = $id;
                $data['created_at'] = $data['created_at'] ?? $now;
                $data['updated_at'] = $now;
                $items[$id] = $data;
                $created[] = $data;
            }
            $this->saveLocalCollection($collection, $items);
            return $created;
        }

        foreach ($records as $data) {
            $created[] = $this->createDocument($collection, $data);
        }
        return $created;
    }

    /**
     * Create or set document with specific ID.
     */
    public function createDocumentWithId(string $collection, string $id, array $data): array
    {
        $data['id'] = $id;
        $data['created_at'] = $data['created_at'] ?? now()->toIso8601String();
        $data['updated_at'] = now()->toIso8601String();

        if (!$this->useLocal && $this->firestore) {
            try {
                $this->firestore->collection($collection)->document($id)->set($data);
                $this->memoryCache[$collection][$id] = $data;
                return $data;
            } catch (\Throwable $e) {
                Log::warning("Firestore createDocumentWithId live error, saving local: " . $e->getMessage());
            }
        }

        $items = $this->loadLocalCollection($collection);
        $items[$id] = $data;
        $this->saveLocalCollection($collection, $items);

        return $data;
    }

    /**
     * Update existing document fields (merge).
     */
    public function updateDocument(string $collection, string $id, array $data): array
    {
        $data['id'] = $id;
        $data['updated_at'] = now()->toIso8601String();

        if (!$this->useLocal && $this->firestore) {
            try {
                $this->firestore->collection($collection)->document($id)->set($data, ['merge' => true]);
                $fresh = $this->firestore->collection($collection)->document($id)->snapshot();
                $result = $fresh->exists() ? array_merge($fresh->data(), ['id' => $id]) : $data;
                $this->memoryCache[$collection][$id] = $result;
                return $result;
            } catch (\Throwable $e) {
                Log::warning("Firestore updateDocument live error, merging local: " . $e->getMessage());
            }
        }

        $items = $this->loadLocalCollection($collection);
        $existing = $items[$id] ?? [];
        $merged = array_merge($existing, $data);
        $items[$id] = $merged;
        $this->saveLocalCollection($collection, $items);

        return $merged;
    }

    /**
     * Delete document by ID.
     */
    public function deleteDocument(string $collection, string $id): bool
    {
        if (!$this->useLocal && $this->firestore) {
            try {
                $this->firestore->collection($collection)->document($id)->delete();
                unset($this->memoryCache[$collection][$id]);
                return true;
            } catch (\Throwable $e) {
                Log::warning("Firestore deleteDocument live error: " . $e->getMessage());
            }
        }

        $items = $this->loadLocalCollection($collection);
        if (isset($items[$id])) {
            unset($items[$id]);
            $this->saveLocalCollection($collection, $items);
            return true;
        }

        return false;
    }

    /**
     * Query documents with filter conditions: [[field, operator, value], ...]
     */
    public function query(string $collection, array $where = []): array
    {
        if (!$this->useLocal && $this->firestore) {
            try {
                $query = $this->firestore->collection($collection);
                foreach ($where as $cond) {
                    if (count($cond) === 3) {
                        [$field, $operator, $value] = $cond;
                        $query = $query->where($field, $operator, $value);
                    }
                }
                $docs = $query->documents();
                $results = [];
                foreach ($docs as $doc) {
                    if ($doc->exists()) {
                        $data = $doc->data();
                        $data['id'] = $doc->id();
                        $results[] = $data;
                    }
                }
                return $results;
            } catch (\Throwable $e) {
                Log::warning("Firestore query live error, falling back local: " . $e->getMessage());
            }
        }

        $items = $this->loadLocalCollection($collection);
        $results = [];

        foreach ($items as $item) {
            $matches = true;
            foreach ($where as $cond) {
                if (count($cond) !== 3) continue;
                [$field, $operator, $val] = $cond;

                $actual = $item[$field] ?? null;

                switch ($operator) {
                    case '=':
                    case '==':
                        if ($actual != $val) $matches = false;
                        break;
                    case '!=':
                        if ($actual == $val) $matches = false;
                        break;
                    case '>':
                        if ($actual <= $val) $matches = false;
                        break;
                    case '>=':
                        if ($actual < $val) $matches = false;
                        break;
                    case '<':
                        if ($actual >= $val) $matches = false;
                        break;
                    case '<=':
                        if ($actual > $val) $matches = false;
                        break;
                    case 'in':
                        if (!is_array($val) || !in_array($actual, $val, true)) $matches = false;
                        break;
                }

                if (!$matches) break;
            }

            if ($matches) {
                $results[] = $item;
            }
        }

        return $results;
    }

    /**
     * Load JSON collection with per-request in-memory memoization.
     */
    protected function loadLocalCollection(string $collection): array
    {
        if (isset($this->memoryCache[$collection])) {
            return $this->memoryCache[$collection];
        }

        $file = "{$this->storagePath}/{$collection}.json";
        if (!file_exists($file)) {
            return $this->memoryCache[$collection] = [];
        }

        $content = @file_get_contents($file);
        if (!$content) {
            return $this->memoryCache[$collection] = [];
        }

        $decoded = json_decode($content, true);
        return $this->memoryCache[$collection] = (is_array($decoded) ? $decoded : []);
    }

    /**
     * Save JSON collection and update in-memory cache.
     */
    protected function saveLocalCollection(string $collection, array $items): void
    {
        $this->memoryCache[$collection] = $items;
        $file = "{$this->storagePath}/{$collection}.json";
        @file_put_contents($file, json_encode($items, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
    }
}
