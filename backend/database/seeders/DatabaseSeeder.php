<?php

namespace Database\Seeders;

use App\Services\FirestoreService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;

/**
 * AuraPilates Production Database Seeder
 *
 * Populates Firestore with 45 realistic members, certified trainers, admin accounts,
 * weekly Reformer/Cadillac timetable, injury/spine profiles, payments, and events.
 */
class DatabaseSeeder extends Seeder
{
    protected FirestoreService $firestore;

    public function __construct(FirestoreService $firestore)
    {
        $this->firestore = $firestore;
    }

    public function run(): void
    {
        $this->command->info("Seeding AuraPilates Firestore database with realistic studio data...");

        // 1. Seed 5 Admins
        $adminIds = $this->seedAdmins();

        // 2. Seed 5 Instructors / Trainers
        $trainerIds = $this->seedTrainers();

        // 3. Seed 35 Realistic Clients (Total 45 Studio Users)
        $clientIds = $this->seedClients($trainerIds);

        // 4. Seed 15 Sessions (Morning & Evening Pilates Batches)
        $sessionIds = $this->seedSessions($trainerIds);

        // 5. Seed Medical Profiles for ~25 Clients
        $this->seedMedicalProfiles($clientIds);

        // 6. Seed Bookings
        $this->seedBookings($clientIds, $sessionIds);

        // 7. Seed Payments Ledger
        $this->seedPayments($clientIds);

        // 8. Seed Specialty Events
        $this->seedEvents();

        $this->command->info("✓ AuraPilates database seeded successfully with 45 members, 15 sessions, and medical sheets.");
    }

    protected function seedAdmins(): array
    {
        $admins = [
            ['name' => 'Aditi Sen (Studio Director)', 'email' => 'aditi.sen@aurapilates.com', 'phone' => '+919820011221'],
            ['name' => 'Vikram Oberoi (Operations Lead)', 'email' => 'vikram.oberoi@aurapilates.com', 'phone' => '+919820011222'],
            ['name' => 'Radhika Nair (Floor Manager)', 'email' => 'radhika.nair@aurapilates.com', 'phone' => '+919820011223'],
            ['name' => 'Siddharth Varma (Admin)', 'email' => 'siddharth.varma@aurapilates.com', 'phone' => '+919820011224'],
            ['name' => 'Admin Sandbox', 'email' => 'admin@aurapilates.com', 'phone' => '+919800000001'],
        ];

        $ids = [];
        foreach ($admins as $a) {
            $existing = $this->firestore->query('users', [['email', '=', $a['email']]]);
            if (!empty($existing)) {
                $ids[] = $existing[0]['id'];
                continue;
            }

            $doc = $this->firestore->createDocument('users', [
                'name'              => $a['name'],
                'email'             => $a['email'],
                'phone'             => $a['phone'],
                'password'          => Hash::make('admin123'),
                'role'              => 'admin',
                'credits'           => 999,
                'batch'             => 'Management',
                'fee_status'        => 'paid',
                'has_medical_alert' => false,
                'created_at'        => now()->toIso8601String(),
            ]);
            $ids[] = $doc['id'];
        }

        return $ids;
    }

    protected function seedTrainers(): array
    {
        $trainers = [
            ['name' => 'Natasha Mehta', 'email' => 'natasha.trainer@aurapilates.com', 'phone' => '+919821100001', 'specialty' => 'Classical Reformer & Pelvic Health'],
            ['name' => 'Devansh Mathur', 'email' => 'devansh.trainer@aurapilates.com', 'phone' => '+919821100002', 'specialty' => 'Cadillac & Spine Rehabilitation'],
            ['name' => 'Zara Fernandez', 'email' => 'zara.trainer@aurapilates.com', 'phone' => '+919821100003', 'specialty' => 'Pre/Post-Natal Mat & Alignment'],
            ['name' => 'Kabir Khanna', 'email' => 'kabir.trainer@aurapilates.com', 'phone' => '+919821100004', 'specialty' => 'Athletic Reformer & Injury Recovery'],
            ['name' => 'Trainer Demo', 'email' => 'trainer@aurapilates.com', 'phone' => '+919800000002', 'specialty' => 'Master Reformer Specialist'],
        ];

        $ids = [];
        foreach ($trainers as $t) {
            $existing = $this->firestore->query('users', [['email', '=', $t['email']]]);
            if (!empty($existing)) {
                $ids[] = $existing[0]['id'];
                continue;
            }

            $doc = $this->firestore->createDocument('users', [
                'name'              => $t['name'],
                'email'             => $t['email'],
                'phone'             => $t['phone'],
                'password'          => Hash::make('trainer123'),
                'role'              => 'trainer',
                'specialty'         => $t['specialty'],
                'bio'               => 'Comprehensive 500-hour PMA certified Pilates apparatus specialist.',
                'credits'           => 100,
                'batch'             => 'Instructors',
                'fee_status'        => 'paid',
                'has_medical_alert' => false,
                'created_at'        => now()->toIso8601String(),
            ]);
            $ids[] = $doc['id'];
        }

        return $ids;
    }

    protected function seedClients(array $trainerIds): array
    {
        $names = [
            'Priya Sharma', 'Arjun Mehta', 'Kavita Desai', 'Rohan Gupta', 'Anita Joshi',
            'Sunita Rao', 'Vikram Malhotra', 'Meera Patel', 'Ananya Reddy', 'Karan Singhania',
            'Pooja Verma', 'Neha Kapoor', 'Rajesh Nair', 'Divya Iyer', 'Sanjay Bansal',
            'Tanvi Shah', 'Aditya Roy', 'Nisha Choudhury', 'Gautam Bhatia', 'Ritu Saxena',
            'Aakash Deshmukh', 'Simran Batra', 'Manish Agarwal', 'Tara Sundaram', 'Harsh Vardhan',
            'Shreya Kulkarni', 'Naveen Menon', 'Pallavi Sen', 'Varun Goswami', 'Kiran Trivedi',
            'Esha Chatterjee', 'Mohit Pillai', 'Bhavna Chawla', 'Sameer Mukherjee', 'Client Demo'
        ];

        $batches = [
            'Morning Dawn Reformer (06:30 AM)',
            'Peak Morning Reformer (07:30 AM)',
            'Mid-Morning Cadillac (08:30 AM)',
            'Sunset Mat Flow (05:00 PM)',
            'Evening Power Reformer (06:00 PM)',
            'Night Restoration (07:00 PM)'
        ];

        $ids = [];
        $i = 0;

        foreach ($names as $name) {
            $i++;
            $cleanName = strtolower(str_replace(' ', '.', $name));
            $email = ($name === 'Client Demo') ? 'client@aurapilates.com' : "{$cleanName}@gmail.com";
            $phone = ($name === 'Client Demo') ? '+919800000003' : '+9198' . sprintf('%08d', 20000000 + $i);

            $existing = $this->firestore->query('users', [['email', '=', $email]]);
            if (!empty($existing)) {
                $ids[] = $existing[0]['id'];
                continue;
            }

            // Fee status distribution (75% paid, 25% due)
            $isPaid = ($i % 4 !== 0);
            $credits = $isPaid ? rand(3, 14) : 0;
            $feeStatus = $isPaid ? 'paid' : 'due';
            $assignedTrainerId = $trainerIds[array_rand($trainerIds)];
            $batch = $batches[$i % count($batches)];

            $doc = $this->firestore->createDocument('users', [
                'name'                => $name,
                'email'               => $email,
                'phone'               => $phone,
                'password'            => Hash::make('client123'),
                'role'                => 'client',
                'credits'             => $credits,
                'batch'               => $batch,
                'fee_status'          => $feeStatus,
                'assigned_trainer_id' => $assignedTrainerId,
                'has_medical_alert'   => ($i % 2 === 0), // alternate
                'created_at'          => now()->subDays(rand(5, 90))->toIso8601String(),
            ]);

            $ids[] = $doc['id'];
        }

        return $ids;
    }

    protected function seedSessions(array $trainerIds): array
    {
        $t1 = $trainerIds[0] ?? 'trainer_1';
        $t2 = $trainerIds[1] ?? 'trainer_2';
        $t3 = $trainerIds[2] ?? 'trainer_3';
        $t4 = $trainerIds[3] ?? 'trainer_4';
        $t5 = $trainerIds[4] ?? $t1;

        $sessions = [
            // Morning Batches
            ['title' => 'Dawn Reformer Flow', 'trainer_id' => $t5, 'start_time' => '06:30 AM', 'end_time' => '07:25 AM', 'apparatus' => 'reformer', 'capacity' => 6, 'day_of_week' => 'Monday', 'level' => 'all_levels'],
            ['title' => 'Peak Spine & Core Alignment', 'trainer_id' => $t2, 'start_time' => '07:30 AM', 'end_time' => '08:25 AM', 'apparatus' => 'reformer', 'capacity' => 6, 'day_of_week' => 'Monday', 'level' => 'intermediate'],
            ['title' => 'Cadillac Trapeze Rehab', 'trainer_id' => $t3, 'start_time' => '08:30 AM', 'end_time' => '09:25 AM', 'apparatus' => 'cadillac', 'capacity' => 4, 'day_of_week' => 'Monday', 'level' => 'all_levels'],

            ['title' => 'Athletic Reformer Burn', 'trainer_id' => $t4, 'start_time' => '06:30 AM', 'end_time' => '07:25 AM', 'apparatus' => 'reformer', 'capacity' => 6, 'day_of_week' => 'Tuesday', 'level' => 'advanced'],
            ['title' => 'Classic Reformer Principles', 'trainer_id' => $t1, 'start_time' => '07:30 AM', 'end_time' => '08:25 AM', 'apparatus' => 'reformer', 'capacity' => 6, 'day_of_week' => 'Tuesday', 'level' => 'beginner'],
            ['title' => 'Prenatal & Pelvic Health Mat', 'trainer_id' => $t3, 'start_time' => '08:30 AM', 'end_time' => '09:25 AM', 'apparatus' => 'mat', 'capacity' => 8, 'day_of_week' => 'Tuesday', 'level' => 'all_levels'],

            ['title' => 'Midweek Reformer Vitality', 'trainer_id' => $t2, 'start_time' => '06:30 AM', 'end_time' => '07:25 AM', 'apparatus' => 'reformer', 'capacity' => 6, 'day_of_week' => 'Wednesday', 'level' => 'intermediate'],
            ['title' => 'Cadillac Strength & Articulation', 'trainer_id' => $t4, 'start_time' => '07:30 AM', 'end_time' => '08:25 AM', 'apparatus' => 'cadillac', 'capacity' => 4, 'day_of_week' => 'Wednesday', 'level' => 'intermediate'],
            ['title' => 'Sculpt & Precision Reformer', 'trainer_id' => $t5, 'start_time' => '08:30 AM', 'end_time' => '09:25 AM', 'apparatus' => 'reformer', 'capacity' => 6, 'day_of_week' => 'Wednesday', 'level' => 'all_levels'],

            // Evening Batches
            ['title' => 'Sunset Spine Release Mat', 'trainer_id' => $t3, 'start_time' => '05:00 PM', 'end_time' => '05:55 PM', 'apparatus' => 'mat', 'capacity' => 8, 'day_of_week' => 'Thursday', 'level' => 'all_levels'],
            ['title' => 'Evening Power Reformer', 'trainer_id' => $t2, 'start_time' => '06:00 PM', 'end_time' => '06:55 PM', 'apparatus' => 'reformer', 'capacity' => 6, 'day_of_week' => 'Thursday', 'level' => 'advanced'],
            ['title' => 'Decompress & Restore Reformer', 'trainer_id' => $t1, 'start_time' => '07:00 PM', 'end_time' => '07:55 PM', 'apparatus' => 'reformer', 'capacity' => 6, 'day_of_week' => 'Thursday', 'level' => 'all_levels'],

            ['title' => 'Friday Dynamic Reformer Flow', 'trainer_id' => $t4, 'start_time' => '05:00 PM', 'end_time' => '05:55 PM', 'apparatus' => 'reformer', 'capacity' => 6, 'day_of_week' => 'Friday', 'level' => 'intermediate'],
            ['title' => 'Post-Work Cadillac Stretch', 'trainer_id' => $t3, 'start_time' => '06:00 PM', 'end_time' => '06:55 PM', 'apparatus' => 'cadillac', 'capacity' => 4, 'day_of_week' => 'Friday', 'level' => 'all_levels'],
            ['title' => 'Weekend Jumpstart Reformer', 'trainer_id' => $t5, 'start_time' => '09:00 AM', 'end_time' => '09:55 AM', 'apparatus' => 'reformer', 'capacity' => 6, 'day_of_week' => 'Saturday', 'level' => 'all_levels'],
        ];

        $sessionIds = [];
        foreach ($sessions as $s) {
            $trainer = $this->firestore->getDocument('users', $s['trainer_id']);
            $s['trainer_name'] = $trainer['name'] ?? 'Instructor';
            $s['booked_count'] = rand(2, 5); // realistic active booking load
            $s['created_at'] = now()->toIso8601String();

            $doc = $this->firestore->createDocument('sessions', $s);
            $sessionIds[] = $doc['id'];
        }

        return $sessionIds;
    }

    protected function seedMedicalProfiles(array $clientIds): void
    {
        $profiles = [
            [
                'injuries'          => 'Left shoulder impingement during overhead press; avoids full arm weight bearing on short box.',
                'spinal_conditions' => 'L4-L5 disc protrusion diagnosed in 2023. Needs lumbar spine neutral, avoid aggressive spinal flexion.',
                'surgeries'         => 'Right arthroscopic knee repair (2021).',
                'pregnancy_status'  => 'Not applicable',
                'flexibility_notes' => 'Tight hamstrings and psoas; requires footbar extender.',
                'emergency_contact' => ['name' => 'Kunal Sharma', 'phone' => '+919811223344', 'relation' => 'Spouse'],
            ],
            [
                'injuries'          => 'Mild wrist strain on right carpal tunnel.',
                'spinal_conditions' => 'Scoliosis (18 degree Thoracic C-curve right). Asymmetrical shoulder heights.',
                'surgeries'         => 'None',
                'pregnancy_status'  => 'Post-natal (7 months postpartum). Diastasis recti healed to 1 finger width.',
                'flexibility_notes' => 'Hypermobile hip flexors; watch for hyperextension.',
                'emergency_contact' => ['name' => 'Dr. R. Desai', 'phone' => '+919822334455', 'relation' => 'Father'],
            ],
            [
                'injuries'          => 'Chronic neck stiffness from long computer desk hours.',
                'spinal_conditions' => 'Cervical spondylosis (C5-C6). Needs extra headrest cushion on reformer carriage.',
                'surgeries'         => 'None',
                'pregnancy_status'  => 'Pre-natal (Second trimester, 20 weeks). Avoid lying flat on back for > 3 minutes.',
                'flexibility_notes' => 'Relaxin hormone elevated, keep range of motion controlled.',
                'emergency_contact' => ['name' => 'Aman Gupta', 'phone' => '+919833445566', 'relation' => 'Husband'],
            ],
            [
                'injuries'          => 'Right ankle sprain recovery; restricted inversion/eversion.',
                'spinal_conditions' => 'None reported.',
                'surgeries'         => 'Appendectomy (2018).',
                'pregnancy_status'  => 'Not applicable',
                'flexibility_notes' => 'General lower body tightness; benefits from reformer feet-in-straps series.',
                'emergency_contact' => ['name' => 'Sunil Joshi', 'phone' => '+919844556677', 'relation' => 'Brother'],
            ],
            [
                'injuries'          => 'Bilateral plantar fasciitis.',
                'spinal_conditions' => 'Mild lordosis with anterior pelvic tilt.',
                'surgeries'         => 'None',
                'pregnancy_status'  => 'Not applicable',
                'flexibility_notes' => 'Hamstrings extremely tight.',
                'emergency_contact' => ['name' => 'Deepa Rao', 'phone' => '+919855667788', 'relation' => 'Mother'],
            ],
        ];

        $totalProfiles = count($profiles);
        foreach ($clientIds as $index => $cid) {
            // Seed for ~75% of clients
            if ($index % 4 === 0) continue;

            $p = $profiles[$index % $totalProfiles];
            $p['user_id'] = $cid;
            $p['updated_at'] = now()->subDays(rand(1, 45))->toIso8601String();

            $this->firestore->updateDocument('medical_records', $cid, $p);
        }
    }

    protected function seedBookings(array $clientIds, array $sessionIds): void
    {
        if (empty($sessionIds) || empty($clientIds)) return;

        // Create 20 realistic bookings across today and the coming week
        for ($i = 0; $i < 20; $i++) {
            $clientId = $clientIds[$i % count($clientIds)];
            $sessionId = $sessionIds[$i % count($sessionIds)];

            $session = $this->firestore->getDocument('sessions', $sessionId);
            $client = $this->firestore->getDocument('users', $clientId);

            $dateOffset = ($i % 5);
            $date = now()->addDays($dateOffset)->format('Y-m-d');

            $this->firestore->createDocument('bookings', [
                'session_id'    => $sessionId,
                'user_id'       => $clientId,
                'user_name'     => $client['name'] ?? 'Member',
                'user_phone'    => $client['phone'] ?? '+919820000000',
                'session_title' => $session['title'] ?? 'Reformer Pilates',
                'apparatus'     => $session['apparatus'] ?? 'reformer',
                'start_time'    => $session['start_time'] ?? '07:30 AM',
                'trainer_name'  => $session['trainer_name'] ?? 'Instructor',
                'date'          => $date,
                'status'        => ($i === 2) ? 'rescheduled' : 'confirmed',
                'created_at'    => now()->subDays(rand(1, 10))->toIso8601String(),
            ]);
        }
    }

    protected function seedPayments(array $clientIds): void
    {
        $packages = [
            ['name' => '10-Class Reformer Pack', 'amount' => 7500, 'credits' => 10],
            ['name' => 'Unlimited Monthly', 'amount' => 12000, 'credits' => 999],
            ['name' => 'Single Session', 'amount' => 850, 'credits' => 1],
        ];

        for ($i = 0; $i < 15; $i++) {
            $clientId = $clientIds[$i % count($clientIds)];
            $client = $this->firestore->getDocument('users', $clientId);
            $pkg = $packages[$i % count($packages)];

            $orderId = 'order_seed_' . substr(md5((string) $i), 0, 14);
            $payId = 'pay_rzp_' . substr(md5((string) ($i * 99)), 0, 14);

            $this->firestore->createDocument('payments', [
                'user_id'             => $clientId,
                'user_name'           => $client['name'] ?? 'Pilates Member',
                'user_email'          => $client['email'] ?? null,
                'package_name'        => $pkg['name'],
                'amount'              => $pkg['amount'],
                'currency'            => 'INR',
                'credits'             => $pkg['credits'],
                'razorpay_order_id'   => $orderId,
                'razorpay_payment_id' => $payId,
                'status'              => 'paid',
                'created_at'          => now()->subDays(rand(1, 28))->toIso8601String(),
            ]);
        }
    }

    protected function seedEvents(): void
    {
        $events = [
            [
                'title'       => 'Weekend Mat & Tibetan Sound Bath',
                'date'        => now()->addDays(6)->format('Y-m-d'),
                'time'        => 'Saturday 10:00 AM - 12:00 PM',
                'fee'         => '₹1,500',
                'instructor'  => 'Zara Fernandez & Tibetan Bowl Healer',
                'description' => 'Immerse in 60 minutes of restorative Pilates Mat decompression followed by 60 minutes of vibrational sound frequency healing with 7 hand-hammered singing bowls.',
                'image_url'   => 'https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=800&q=80',
                'created_at'  => now()->toIso8601String(),
            ],
            [
                'title'       => 'Reformer Jumpboard & Cardio Core Masterclass',
                'date'        => now()->addDays(12)->format('Y-m-d'),
                'time'        => 'Sunday 11:30 AM - 01:00 PM',
                'fee'         => '₹2,200',
                'instructor'  => 'Kabir Khanna (Lead Athletic Trainer)',
                'description' => 'High-energy, low-impact cardiovascular training utilizing the padded jumpboard attachment on Balanced Body Studio Reformers. Build plyometric power while protecting joints.',
                'image_url'   => 'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=800&q=80',
                'created_at'  => now()->toIso8601String(),
            ],
            [
                'title'       => 'Prenatal Pelvic Floor & Spine Resilience Clinic',
                'date'        => now()->addDays(20)->format('Y-m-d'),
                'time'        => 'Saturday 04:00 PM - 05:30 PM',
                'fee'         => '₹1,800',
                'instructor'  => 'Natasha Mehta (Women\'s Health Specialist)',
                'description' => 'Safe, evidence-backed apparatus progressions tailored to second and third-trimester expectant mothers. Focus on pelvic sling stability, breathwork, and sacrum decompression.',
                'image_url'   => 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80',
                'created_at'  => now()->toIso8601String(),
            ],
        ];

        foreach ($events as $ev) {
            $this->firestore->createDocument('events', $ev);
        }
    }
}
