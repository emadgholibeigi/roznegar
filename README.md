# روزنگار

روزنگار یک برنامهٔ فارسی برای مدیریت کارها، تقویم شمسی، عادت‌ها، امور مالی، هدف‌ها، یادداشت‌ها و زمان تمرکز است. اطلاعات برنامه در حافظهٔ محلی دستگاه ذخیره می‌شود.

## اجرای نسخهٔ وب

پیش‌نیاز: Node.js 22.12 یا جدیدتر.

```sh
npm install
npm run dev
```

## ساخت نسخهٔ وب

```sh
npm run build
npm run preview
```

## ساخت APK اندروید

پیش‌نیاز: Android SDK نصب‌شده و Java 21 یا جدیدتر.

```sh
npm install
npm run android:build
```

فایل نصب آزمایشی در این مسیر ساخته می‌شود:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

این APK برای نصب مستقیم و آزمایش است؛ برای انتشار در فروشگاه، نسخهٔ release را با کلید امضای اختصاصی خود امضا کنید.

## فرمان‌های مفید

- `npm run lint` بررسی TypeScript
- `npm test` اجرای آزمون‌های واحد
- `npm run android:sync` همگام‌سازی فایل‌های وب با پروژهٔ Android
- `npm run android:open` باز کردن پروژه در Android Studio
