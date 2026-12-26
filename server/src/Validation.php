<?php
declare(strict_types=1);
final class ApiFault extends RuntimeException {
    public function __construct(public readonly int $status, string $message, public readonly int $retryAfter = 0) { parent::__construct($message); }
}
final class Validation {
    public static function phone(mixed $value): string {
        if (!is_string($value)) throw new ApiFault(422, 'شماره موبایل معتبر نیست.');
        $value = strtr($value, array_combine(preg_split('//u', '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', -1, PREG_SPLIT_NO_EMPTY), str_split('01234567890123456789')));
        $value = preg_replace('/[\s()\-]/u', '', trim($value));
        $value = preg_replace('/^(?:\+98|0098|98)(9\d{9})$/', '0$1', $value);
        if (!preg_match('/^09[0-9]{9}$/D', $value)) throw new ApiFault(422, 'شماره موبایل را به شکل ۰۹۱۲۳۴۵۶۷۸۹ وارد کنید.');
        return $value;
    }
    public static function password(mixed $value): string {
        if (!is_string($value) || mb_strlen($value) < 8 || strlen($value) > 72 || str_contains($value, "\0")) throw new ApiFault(422, 'رمز باید حداقل ۸ نویسه و حداکثر ۷۲ بایت باشد.');
        return $value;
    }
    public static function name(mixed $value): string {
        if (!is_string($value) || mb_strlen(trim($value)) < 1 || mb_strlen(trim($value)) > 100) throw new ApiFault(422, 'نام باید بین ۱ تا ۱۰۰ نویسه باشد.');
        return trim($value);
    }
    public static function operation(mixed $op): array {
        if (!is_array($op) || !is_string($op['id'] ?? null) || !preg_match('/^[a-f0-9-]{36}$/D', $op['id']) || !is_string($op['key'] ?? null) || !is_int($op['baseRevision'] ?? null) || $op['baseRevision'] < 0 || !array_key_exists('value', $op)) throw new ApiFault(422, 'ساختار تغییر معتبر نیست.');
        if (!preg_match('#^(tasks|events|habits|transactions|budgets|recurringBills|notes|goals|focusSessions|wellnessLogs|journalEntries|settings)/([A-Za-z0-9_.:-]{1,140})$#D', $op['key'], $match)) throw new ApiFault(422, 'شناسهٔ داده معتبر نیست.');
        [$all, $collection, $id] = $match;
        if (in_array($id, ['__proto__', 'prototype', 'constructor'], true)) throw new ApiFault(422, 'شناسهٔ داده معتبر نیست.');
        $value = $op['value'];
        if (strlen(json_encode($value, JSON_THROW_ON_ERROR)) > 65536) throw new ApiFault(413, 'اندازهٔ هر داده باید کمتر از ۶۴ کیلوبایت باشد.');
        if ($collection === 'settings') {
            $allowed = ['userName', 'theme', 'persianDigits', 'dailyWaterGoal', 'focusMinutes', 'shortBreakMinutes', 'longBreakMinutes', 'soundEnabled', 'enabledFeatures', 'customCategories'];
            if (!in_array($id, $allowed, true) || $value === null) throw new ApiFault(422, 'تنظیمات معتبر نیست.');
            if ($id === 'userName' && (!is_string($value) || mb_strlen($value) > 100)) throw new ApiFault(422, 'نام معتبر نیست.');
            if ($id === 'theme' && !in_array($value, ['light', 'dark'], true)) throw new ApiFault(422, 'پوسته معتبر نیست.');
            if (in_array($id, ['persianDigits', 'soundEnabled'], true) && !is_bool($value)) throw new ApiFault(422, 'مقدار تنظیمات معتبر نیست.');
            $bounds = ['dailyWaterGoal' => [1, 20], 'focusMinutes' => [5, 90], 'shortBreakMinutes' => [1, 30], 'longBreakMinutes' => [5, 60]];
            if (isset($bounds[$id]) && (!is_int($value) || $value < $bounds[$id][0] || $value > $bounds[$id][1])) throw new ApiFault(422, 'مدت یا هدف معتبر نیست.');
            if ($id === 'enabledFeatures' && (!is_array($value) || count($value) > 20 || array_filter($value, fn($item) => !is_bool($item)))) throw new ApiFault(422, 'بخش‌های برنامه معتبر نیست.');
            if ($id === 'customCategories') {
                if (!is_array($value) || !array_is_list($value) || count($value) > 200) throw new ApiFault(422, 'دسته‌ها معتبر نیستند.');
                foreach ($value as $category) {
                    if (!is_array($category)) throw new ApiFault(422, 'دسته معتبر نیست.');
                    self::strings($category, ['id','label','createdAt']);
                    if (!in_array($category['color'] ?? null, ['teal','sky','indigo','amber','rose','emerald','slate'], true)) throw new ApiFault(422, 'رنگ دسته معتبر نیست.');
                }
            }
        } elseif ($value !== null) {
            if (!is_array($value) || array_is_list($value)) throw new ApiFault(422, 'محتوای داده معتبر نیست.');
            $field = in_array($collection, ['wellnessLogs', 'journalEntries'], true) ? 'date' : ($collection === 'budgets' ? 'category' : 'id');
            if (($value[$field] ?? null) !== $id) throw new ApiFault(422, 'شناسه و محتوای داده یکسان نیستند.');
            self::record($collection, $value);
        }
        return ['id' => $op['id'], 'key' => $op['key'], 'value' => $value, 'baseRevision' => $op['baseRevision']];
    }
    private static function strings(array $data, array $fields): void {
        foreach ($fields as $field) if (!is_string($data[$field] ?? null)) throw new ApiFault(422, 'فیلد متنی داده معتبر نیست.');
    }
    private static function number(array $data, string $field, float $min = 0, float $max = 1.0e15): void {
        $value = $data[$field] ?? null;
        if ((!is_int($value) && !is_float($value)) || !is_finite((float)$value) || $value < $min || $value > $max) throw new ApiFault(422, 'مقدار عددی داده معتبر نیست.');
    }
    private static function dates(array $values): void {
        foreach ($values as $date) {
            if (!is_string($date) || !preg_match('/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/D', $date, $parts) || !checkdate((int)$parts[2], (int)$parts[3], (int)$parts[1])) throw new ApiFault(422, 'تاریخ داده معتبر نیست.');
        }
    }
    private static function record(string $collection, array $value): void {
        $textFields = [
            'tasks' => ['title','description','dueDate','category','project','recurrence','createdAt'],
            'events' => ['title','date','startTime','endTime','category'],
            'habits' => ['title','category','createdAt'],
            'transactions' => ['title','category','date'],
            'recurringBills' => ['title','category'],
            'notes' => ['title','content','folder','date','updatedAt'],
            'goals' => ['title','description','category','targetDate','createdAt'],
            'journalEntries' => ['date','highlight','tomorrowFocus','freeform','updatedAt'],
            'wellnessLogs' => ['date'],
            'focusSessions' => ['date','mode','completedAt'],
        ];
        self::strings($value, $textFields[$collection] ?? []);
        if (isset($value['title']) && mb_strlen($value['title']) > 1000) throw new ApiFault(422, 'عنوان داده طولانی است.');
        $arrays = ['tasks'=>['subtasks'],'habits'=>['completedDates'],'recurringBills'=>['paidMonths'],'notes'=>['tags'],'goals'=>['milestones'],'journalEntries'=>['gratitude']];
        foreach ($arrays[$collection] ?? [] as $field) if (!is_array($value[$field] ?? null) || !array_is_list($value[$field])) throw new ApiFault(422, 'فهرست‌های داده معتبر نیستند.');
        foreach (['date','dueDate','targetDate'] as $field) if (isset($value[$field]) && $value[$field] !== '') self::dates([$value[$field]]);
        if ($collection === 'tasks') {
            if (!in_array($value['status'] ?? null, ['todo','in_progress','done'], true) || !in_array($value['priority'] ?? null, ['p1','p2','p3','p4','p5'], true)) throw new ApiFault(422, 'وضعیت کار معتبر نیست.');
            foreach ($value['subtasks'] as $subtask) { if (!is_array($subtask) || !is_bool($subtask['done'] ?? null)) throw new ApiFault(422, 'زیرکار معتبر نیست.'); self::strings($subtask, ['id','title']); }
        }
        if ($collection === 'habits') { self::number($value, 'targetPerWeek', 1, 7); self::dates($value['completedDates']); }
        if ($collection === 'transactions') {
            if (!in_array($value['type'] ?? null, ['income','expense'], true)) throw new ApiFault(422, 'نوع تراکنش معتبر نیست.');
            self::number($value, 'amount');
        }
        if ($collection === 'budgets') self::number($value, 'limit');
        if ($collection === 'recurringBills') {
            self::number($value, 'amount'); self::number($value, 'dueDayOfJalaliMonth', 1, 31);
            foreach ($value['paidMonths'] as $month) if (!is_string($month) || !preg_match('/^[0-9]{4}-(0[1-9]|1[0-2])$/D', $month)) throw new ApiFault(422, 'ماه پرداخت معتبر نیست.');
        }
        if ($collection === 'notes') {
            if (!is_bool($value['pinned'] ?? null) || !in_array($value['folder'], ['personal','work','ideas','lists'], true)) throw new ApiFault(422, 'یادداشت معتبر نیست.');
            foreach ($value['tags'] as $tag) if (!is_string($tag)) throw new ApiFault(422, 'برچسب معتبر نیست.');
        }
        if ($collection === 'goals') foreach ($value['milestones'] as $milestone) { if (!is_array($milestone) || !is_bool($milestone['done'] ?? null)) throw new ApiFault(422, 'مرحلهٔ هدف معتبر نیست.'); self::strings($milestone, ['id','title']); }
        if ($collection === 'journalEntries') foreach ($value['gratitude'] as $entry) if (!is_string($entry)) throw new ApiFault(422, 'روزنوشت معتبر نیست.');
        if ($collection === 'wellnessLogs') {
            self::number($value, 'waterGlasses', 0, 1000); self::number($value, 'sleepHours', 0, 24);
            if (isset($value['mood']) && !in_array($value['mood'], ['great','good','neutral','tired','stressed'], true)) throw new ApiFault(422, 'حال روز معتبر نیست.');
        }
        if ($collection === 'focusSessions') {
            self::number($value, 'durationMinutes', 0, 1440);
            if (!in_array($value['mode'], ['focus','short_break','long_break'], true)) throw new ApiFault(422, 'نوع زمان‌سنج معتبر نیست.');
        }
    }
}
