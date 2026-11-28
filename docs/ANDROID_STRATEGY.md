# استراتيجية Android والهاتف المستهدف

## حالة البناء الحالية — 28 نوفمبر 2026

تم إنتاج محرر Godot Android ARM64 مع تعديلات مرشد Godot عبر GitHub Actions.

- Godot: 4.7.2-stable.
- الفرع: `cloud-build-cache`.
- Commit: `67e41e093a71918a750f96f5d4d8b17c2b128bf3`.
- Workflow run: [46134390108](https://github.com/codemjd/mini/actions/runs/46134390108).
- النتيجة: جميع خطوات المهمة نجحت.
- APK: [تنزيل مباشر](https://github.com/codemjd/mini/releases/download/godot-mentor-android-5/android_editor-android-debug.apk).
- الإصدار: [godot-mentor-android-5](https://github.com/codemjd/mini/releases/tag/godot-mentor-android-5).
- الحجم: 167,064,301 بايت.
- تحقق توقيع APK بواسطة `apksigner` وحُسب SHA-256.
- هذا Debug APK. لم يثبت بعد على جهاز فعلي، ولا يُعد إصدار متجر أو ضمان توافق نهائي.

## ما نعرفه عن المحرر الرسمي

Godot يقدم محرر Android يستطيع إنشاء وتطوير وتصدير مشاريع 2D و3D. التجربة على Android ما تزال ذات قيود، منها:
- لا يوجد دعم C#/Mono داخل محرر Android.
- لا يدعم محررات السكربت الخارجية.
- لا يُنصح بـ Forward+ على Android بسبب الأداء.
- تجربة الاستخدام ليست محسّنة بعد لشكل الهواتف الصغيرة.
- توصي الوثائق بلوحة مفاتيح وفأرة لتحسين الإنتاجية.

المصدر: https://docs.godotengine.org/en/stable/tutorials/editor/using_the_android_editor.html

## الجهاز المستهدف

- هاتف Xiaomi Mi A3.
- Android 11.
- Snapdragon 665 / Adreno 610.
- RAM: 4 GB.
- الشاشة: 6.09 بوصة.

تذكر وثائق Godot الحالية أن الحد الأدنى لمحرر Android الأصلي هو 3GB RAM، والموصى به 6GB. كما تتطلب طبقة Compatibility دعم OpenGL ES 3.0 على الأقل. مواصفات Mi A3 الرسمية تؤكد Snapdragon 665 وAdreno 610 وذاكرة 4GB؛ لذلك الجهاز مرشح معقول للتجربة، لكنه أقل من الذاكرة الموصى بها. لا نضمن السلاسة قبل الاختبار على الجهاز نفسه.

المراجع:
- https://docs.godotengine.org/en/latest/about/system_requirements.html
- https://www.mi.com/uk/mi-a3/specs/

## دعم اللمس الموجود أصلًا في Godot 4.7.2

فحصنا `editor/settings/editor_settings.cpp` في المصدر المثبّت، ووجدنا أن Godot يفعّل افتراضيًا على أجهزة اللمس إعدادات منها:
- `interface/touchscreen/enable_touch_optimizations`
- `interface/touchscreen/enable_long_press_as_right_click`
- `interface/touchscreen/haptic_on_long_press`
- `interface/touchscreen/enable_pan_and_scale_gestures`
- `interface/touchscreen/scale_gizmo_handles`

لن نكرر هذه الوظائف أو نغيّر قيمها عشوائيًا. سنحافظ على سلوك Godot الأصلي، ونركز تخصيصنا على لوحة المرشد وتبسيط سير العمل وقابلية القراءة.

## قرارات الأداء الأولية

- واجهة المرشد صغيرة وقابلة للتمرير ولا تفتح صفحات كثيرة في وقت واحد.
- مشاريع التدريب الأولى 2D.
- إعداد عرض المشروع يستخدم GL Compatibility افتراضيًا.
- لا نحمّل أصولًا ضخمة أو نماذج 3D عند فتح المرشد.
- نفصل الدروس والمواد بحيث يمكن تنزيل الدروس الإضافية عند الطلب لاحقًا.
- لا نطلب لوحة مفاتيح خارجية كشرط، لكن يمكن دعمها كخيار إنتاجية.

## الفرق بين تطبيقين

- Godot Editor APK: التطبيق الذي يفتح المحرر لإنشاء المشاريع وتعديلها.
- لعبة Android APK: التطبيق الناتج من تصدير مشروع اللعبة.

هدفنا هو محرر Godot مشتق ومحسّن للمبتدئ، وليس مجرد تصدير مثال تعليمي على أنه المحرر.

## المراحل التالية

1. تثبيت APK على جهاز Android فعلي والتحقق من فتحه وعدم انهياره.
2. التحقق من ظهور اسم التطبيق والهوية العربية وسلوك RTL.
3. فتح مشروع مرشد Godot والتحقق من ظهور الإضافة والـ20 درسًا.
4. تجربة درس الحركة وإنشاء مشهد التدريب وتشغيله.
5. اختبار لوحة المفاتيح واللمس والتمرير وحجم الخط على شاشة هاتف.
6. قياس استهلاك الذاكرة والحرارة والأداء في مشروع 2D بسيط.
7. معالجة العيوب الفعلية قبل أي ادعاء بأن التجربة محسّنة بالكامل للهاتف.

لا نعلن نجاح الاختبار على الهاتف قبل تنفيذه فعليًا.
