# تطبيق منارة الشامل — الإصدار السابع مع التحديث التلقائي المباشر (Manarah v7 Auto-OTA)

مربوط تلقائياً بمستودع **`coronavires75-ops/Manarah-App`** ليتحدث على جميع هواتف المستخدمين المتصلة بالإنترنت تلقائياً بدون إعادة تحميل الـ APK!

## كيف يعمل التحديث التلقائي (Auto-OTA)؟
1. ثبّت ملف **`manarah-v7-debug-apk`** مرة واحدة فقط.
2. فعّل **GitHub Pages** مرة واحدة في إعدادات المستودع (`Settings` ← `Pages` ← `Source: GitHub Actions`).
3. بعد ذلك، أي تعديل ترفعه على ملفات `www/` (الكتب، المواقع، الفتاوى، القصص، الواجهة، أو الأكواد) يقوم مسار **`Publish Live Auto-Update (OTA + Web)`** بنشره خلال **~25 ثانية** على:
   `https://coronavires75-ops.github.io/Manarah-App/`
4. أي جهاز مثبّت عليه التطبيق ومتصل بالإنترنت يفحص `ota-manifest.json` تلقائياً، يحمّل التحديث في الخلفية ويحفظه في `IndexedDB` للعمل **بدون نت أيضاً** مع حماية **التراجع التلقائي (Auto-Rollback)**، وبدون أي تأثير على إشعارات الأذان في الخلفية (`LocalNotifications`).

---
تطوير: **Engineer Mohamed Basem**  
تليجرام: [@Hamoodi_31](https://t.me/Hamoodi_31)  
قناتنا: [https://t.me/The_other_side31](https://t.me/The_other_side31)
