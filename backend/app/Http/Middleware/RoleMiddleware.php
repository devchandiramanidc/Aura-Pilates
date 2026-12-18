<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * AuraPilates Role-Based Access Control Middleware
 *
 * Verifies that the authenticated JWT subject possesses one of the authorized roles.
 */
class RoleMiddleware
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     * @param  string  ...$roles Allowed role names (e.g. 'admin', 'trainer', 'client')
     */
    public function handle(Request $request, Closure $next, ...$roles): Response
    {
        $user = auth()->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated. Valid bearer token required.',
            ], 401);
        }

        $userRole = strtolower($user->role ?? '');

        // Support comma-separated roles in a single param or multiple params
        $flattenedRoles = [];
        foreach ($roles as $role) {
            foreach (explode(',', $role) as $r) {
                $trimmed = trim(strtolower($r));
                if (!empty($trimmed)) {
                    $flattenedRoles[] = $trimmed;
                }
            }
        }

        if (!in_array($userRole, $flattenedRoles, true)) {
            return response()->json([
                'success' => false,
                'message' => "Access denied. Action restricted to [".implode(', ', $flattenedRoles)."] role(s). Your role: '{$userRole}'.",
            ], 403);
        }

        return $next($request);
    }
}
