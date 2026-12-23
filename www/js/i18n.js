(function (global) {
  'use strict';

  /*
   * Progress Plus i18n (Arabic source strings -> French / English).
   *
   * The app was built with Arabic UI strings inline in HTML/JS. Rather than
   * rewriting every view (and risking the PROGRES/ONOU/MyBus logic), this
   * module translates rendered DOM text + attributes with a complete
   * dictionary and pattern rules for interpolated strings. A MutationObserver
   * covers dynamic views, sheets and toasts. Original Arabic text is tracked
   * so switching back to Arabic restores it exactly.
   *
   * The official student/residence/transport card faces (.official-face) are
   * intentionally skipped: the real card keeps its printed labels.
   * API data (module/university names) that does not match the dictionary is
   * left untouched.
   */

  var STORAGE_KEY = 'progress_plus_language';
  var LANGS = ['ar', 'fr', 'en'];
  var current = 'ar';

  // Arabic -> [French, English]
  var DICT = {
    // Navigation / headings
    'الرئيسية': ['Accueil', 'Home'],
    'الدراسة': ['Études', 'Study'],
    'الإطعام': ['Repas', 'Meals'],
    'النقل': ['Transport', 'Transport'],
    'حسابي': ['Compte', 'Account'],
    'الحساب': ['Compte', 'Account'],
    'بطاقاتي': ['Mes cartes', 'My cards'],
    'بطاقة الطالب': ['Carte étudiante', 'Student card'],
    'التنقل الرئيسي': ['Navigation principale', 'Main navigation'],
    'رجوع': ['Retour', 'Back'],
    'وصول سريع': ['Accès rapide', 'Quick access'],
    'الحصة القادمة': ['Prochain cours', 'Next class'],
    'عرض الجدول': ['Planning', 'View timetable'],
    'النقل الجامعي': ['Transport universitaire', 'University transport'],
    'الإطعام الجامعي': ['Restauration universitaire', 'University catering'],
    'عرض الكل': ['Tout voir', 'View all'],
    'الإشعارات': ['Notifications', 'Notifications'],
    'تحديث البيانات': ['Actualiser les données', 'Refresh data'],
    'إغلاق': ['Fermer', 'Close'],
    'اللغة': ['Langue', 'Language'],
    'الإعدادات': ['Paramètres', 'Settings'],
    'معلومات الحساب': ['Informations du compte', 'Account information'],
    'الوضعية الدراسية': ['Inscription', 'Enrolment status'],
    'الأمان': ['Sécurité', 'Security'],
    'تفضيلات الإشعارات': ['Préférences de notification', 'Notification preferences'],

    // Login / policy
    'مرحباً بك': ['Bienvenue', 'Welcome'],
    'سجّل الدخول إلى فضاء الطالب الجامعي': ['Accédez à votre espace étudiant', 'Sign in to your student space'],
    'رقم التسجيل': ['Matricule', 'Registration number'],
    'كلمة المرور': ['Mot de passe', 'Password'],
    'تسجيل الدخول': ['Connexion', 'Sign in'],
    'مرحباً بعودتك': ['Bon retour', 'Welcome back'],
    'سجّل الدخول إلى فضاء الطالب': ['Accédez à votre espace étudiant', 'Sign in to your student space'],
    'أدخل رقم التسجيل': ['Votre matricule', 'Enter your registration number'],
    'أدخل كلمة المرور': ['Votre mot de passe', 'Enter your password'],
    'تذكرني': ['Se souvenir de moi', 'Remember me'],
    'عرض أو إخفاء كلمة المرور': ['Afficher ou masquer le mot de passe', 'Show or hide password'],
    'أقرّ بأن التطبيق غير رسمي ومن تطوير طرف ثالث، وأوافق على': ['Je reconnais que cette application est non officielle, développée par un tiers, et j’accepte', 'I acknowledge this app is unofficial and third-party, and I agree to'],
    'سياسة التطبيق وإخلاء المسؤولية': ['la politique de l’application et la clause de non-responsabilité', 'the app policy and disclaimer'],
    'اتصال مشفّر مباشر بالخوادم الرسمية فقط': ['Connexion chiffrée directe aux serveurs officiels uniquement', 'Encrypted direct connection to official servers only'],
    'تطبيق غير رسمي غير تابع لوزارة التعليم العالي والبحث العلمي أو الديوان الوطني للخدمات الجامعية.': ['Application non officielle, sans lien avec le ministère de l’Enseignement supérieur (MESRS) ni avec l’ONOU.', 'Unofficial app, not affiliated with the Ministry of Higher Education (MESRS) or ONOU.'],
    'طرف ثالث': ['Tiers', 'Third party'],
    'تطبيق مستقل (طرف ثالث)': ['Application indépendante (tiers)', 'Independent app (third party)'],
    'تطبيق Progress Plus مطوّر بشكل مستقل من قبل طرف ثالث، وليس تطبيقاً رسمياً ولا يتبع بأي شكل لوزارة التعليم العالي والبحث العلمي (MESRS) أو الديوان الوطني للخدمات الجامعية (ONOU).': ['Progress Plus est développé de manière indépendante par un tiers. Ce n’est pas une application officielle et elle n’est affiliée ni au MESRS ni à l’ONOU.', 'Progress Plus is developed independently by a third party. It is not an official app and is not affiliated with MESRS or ONOU.'],
    'طبيعة التطبيق': ['Nature de l’application', 'Nature of the app'],
    'يُعد هذا التطبيق واجهة بديلة مساعدة لتسهيل وصول الطالب إلى خدماته الجامعية اليومية، ولا يمثّل أي جهة حكومية أو رسمية.': ['Cette application est une interface alternative qui facilite l’accès de l’étudiant à ses services universitaires quotidiens ; elle ne représente aucune administration officielle.', 'This app is an alternative interface that makes daily university services easier to access; it does not represent any official body.'],
    'الخصوصية وأمان البيانات': ['Confidentialité et sécurité des données', 'Privacy and data security'],
    'يتصل التطبيق مباشرة وعبر اتصال مشفّر (HTTPS) بالخوادم الرسمية المعتمدة فقط (*.mesrs.dz و *.onou.dz). لا يتم إرسال أو جمع كلمة المرور أو بياناتك الشخصية على أي خادم خارجي، وتُحفظ الجلسة مشفّرة محلياً على جهازك فقط.': ['L’application se connecte directement, via HTTPS, uniquement aux serveurs officiels (*.mesrs.dz et *.onou.dz). Votre mot de passe et vos données personnelles ne sont ni envoyés ni collectés sur un serveur externe, et la session est conservée chiffrée localement sur votre appareil.', 'The app connects directly over HTTPS only to the official servers (*.mesrs.dz and *.onou.dz). Your password and personal data are never sent to or collected on an external server, and the session is stored encrypted locally on your device only.'],
    'إخلاء المسؤولية': ['Clause de non-responsabilité', 'Disclaimer'],
    'تبقى المعلومات والنتائج والقرارات المنشورة عبر المنصة الرسمية والمصالح الجامعية هي المرجع المعتمد وحده. استخدامك للتطبيق يعني تفهّمك وموافقتك على هذه السياسة.': ['Les informations, résultats et décisions publiés sur la plateforme officielle et par les services universitaires restent la seule référence valable. En utilisant l’application, vous comprenez et acceptez cette politique.', 'Information, results and decisions published on the official platform and by university services remain the only authoritative reference. By using the app you understand and accept this policy.'],
    'أفهم وأوافق': ['Je comprends et j’accepte', 'I understand and agree'],
    'موافق': ['D’accord', 'OK'],
    'أدخل رقم التسجيل وكلمة المرور': ['Saisissez votre matricule et votre mot de passe', 'Enter your registration number and password'],
    'يرجى الموافقة على سياسة التطبيق أولاً': ['Veuillez d’abord accepter la politique de l’application', 'Please accept the app policy first'],
    'جاري الدخول...': ['Connexion en cours…', 'Signing in…'],
    'فشل تسجيل الدخول': ['Échec de la connexion', 'Sign-in failed'],
    'رقم التسجيل أو كلمة المرور غير صحيحة': ['Matricule ou mot de passe incorrect', 'Incorrect registration number or password'],
    'انتهت الجلسة أو بيانات الدخول غير صحيحة': ['Session expirée ou identifiants incorrects', 'Session expired or incorrect credentials'],
    'انتهت الجلسة، يرجى إعادة الدخول': ['Session expirée, veuillez vous reconnecter', 'Session expired, please sign in again'],
    'يرجى تسجيل الدخول': ['Veuillez vous connecter', 'Please sign in'],

    // Home
    'صباح الخير': ['Bonjour', 'Good morning'],
    'مساء الخير': ['Bonsoir', 'Good evening'],
    'طاب مساؤك': ['Bonne soirée', 'Good evening'],
    'المعدل العام': ['Moyenne générale', 'Overall average'],
    'المعدل': ['Moyenne', 'Average'],
    'مسجل': ['Inscrit', 'Registered'],
    'علاماتي': ['Mes notes', 'My grades'],
    'التوقيت': ['Emploi du temps', 'Timetable'],
    'كشف النقاط': ['Relevé de notes', 'Transcript'],
    'جارية الآن': ['En cours', 'In progress'],
    'الآن': ['Maintenant', 'Now'],
    'اليوم': ['Aujourd’hui', 'Today'],
    'غداً': ['Demain', 'Tomorrow'],
    'لا توجد حصص مسجلة': ['Aucun cours enregistré', 'No classes recorded'],
    'اضغط لإضافة حصصك اليومية': ['Appuyez pour ajouter vos cours', 'Tap to add your daily classes'],
    'إضافة': ['Ajouter', 'Add'],
    'الحافلة القادمة': ['Prochain bus', 'Next bus'],
    'احفظ خطك المفضل لمتابعة أوقات الانطلاق': ['Enregistrez votre ligne favorite pour suivre les départs', 'Save your favourite line to follow departure times'],
    'تصفح': ['Parcourir', 'Browse'],
    'الحجز التلقائي مفعّل في الخلفية': ['Réservation automatique activée en arrière-plan', 'Automatic booking is on in the background'],
    'حجز يدوي حتى 7 أيام دفعة واحدة': ['Réservation manuelle jusqu’à 7 jours à la fois', 'Manual booking up to 7 days at once'],
    'احجز الآن': ['Réserver', 'Book now'],
    'الحجز الأسبوعي (7 أيام)': ['Réservation de la semaine (7 jours)', 'Weekly booking (7 days)'],
    'طالب': ['Étudiant', 'Student'],
    'طالب جامعي': ['Étudiant universitaire', 'University student'],
    'الجامعة': ['Université', 'University'],

    // Cards (controls only; official face is skipped)
    'اضغط على البطاقة لقلبها': ['Appuyez sur la carte pour la retourner', 'Tap the card to flip it'],
    'ملء الشاشة': ['Plein écran', 'Full screen'],

    // Study
    'النقاط': ['Notes', 'Grades'],
    'الكشف': ['Relevé', 'Transcript'],
    'الوضعية': ['Situation', 'Status'],
    'الامتحانات': ['Examens', 'Exams'],
    'امتحان': ['Examen', 'Exam'],
    'المراقبة المستمرة': ['Contrôle continu', 'Continuous assessment'],
    'مراقبة مستمرة': ['Contrôle continu', 'Continuous assessment'],
    'محاكي الاستدراك والنجاح': ['Simulateur de rattrapage et de réussite', 'Retake and pass simulator'],
    'الحصص': ['Cours', 'Classes'],
    'حصة': ['Cours', 'Class'],
    'لا توجد نقاط متوفرة حالياً': ['Aucune note disponible pour le moment', 'No grades available yet'],
    'طعن مقبول': ['Recours accepté', 'Appeal accepted'],
    'قيد المراجعة': ['En cours d’examen', 'Under review'],
    'طعن': ['Recours', 'Appeal'],
    'ناجح': ['Validé', 'Passed'],
    'راسب': ['Non validé', 'Failed'],
    'الكشف السنوي': ['Relevé annuel', 'Annual transcript'],
    'الرصيد:': ['Crédits :', 'Credits:'],
    'السداسي': ['Semestre', 'Semester'],
    'الرصيد المكتسب:': ['Crédits acquis :', 'Credits earned:'],
    'لا يوجد كشف نقاط منشور بعد': ['Aucun relevé publié pour le moment', 'No transcript published yet'],
    'الديون الأكاديمية': ['Dettes académiques', 'Academic debts'],
    'لا توجد ديون': ['Aucune dette', 'No debts'],
    'خطر إقصاء': ['Risque d’exclusion', 'Exclusion risk'],
    'روزنامة الامتحانات غير منشورة بعد': ['Calendrier des examens non publié', 'Exam schedule not published yet'],
    'الأفواج والفروع': ['Groupes et sections', 'Groups and sections'],
    'غير متوفر حالياً': ['Non disponible actuellement', 'Not available yet'],
    'فوج': ['Groupe', 'Group'],
    'تبرئة الذمة (Quitus)': ['Quitus', 'Clearance (Quitus)'],
    'محدّث': ['À jour', 'Updated'],
    'القسم': ['Département', 'Department'],
    'مكتبة الكلية': ['Bibliothèque de la faculté', 'Faculty library'],
    'المكتبة المركزية': ['Bibliothèque centrale', 'Central library'],
    'الإقامة الجامعية': ['Résidence universitaire', 'University residence'],
    'المنحة': ['Bourse', 'Grant'],
    'مُبرّأ': ['Quitte', 'Cleared'],
    'قيد التسوية': ['En régularisation', 'Being settled'],
    'لا توجد بيانات تبرئة ذمة': ['Aucune donnée de quitus', 'No clearance data'],
    'السجل الإداري': ['Dossier administratif', 'Administrative record'],
    'سجل نظيف': ['Dossier propre', 'Clean record'],
    'مقصى': ['Exclu', 'Excluded'],
    'عطلة أكاديمية': ['Congé académique', 'Academic leave'],
    'إقصاء': ['Exclusion', 'Exclusion'],
    'غياب': ['Absence', 'Absence'],
    'لا توجد حصص مسجلة بعد': ['Aucun cours enregistré pour le moment', 'No classes recorded yet'],
    'جدول الحصص الأسبوعي': ['Emploi du temps hebdomadaire', 'Weekly timetable'],
    'جدول الحصص الأسبوعي — Progress Plus': ['Emploi du temps hebdomadaire — Progress Plus', 'Weekly timetable — Progress Plus'],
    'جدول الحصص لشاشة القفل': ['Emploi du temps pour l’écran de verrouillage', 'Timetable for the lock screen'],
    'حفظ أو مشاركة جدول الحصص': ['Enregistrer ou partager l’emploi du temps', 'Save or share the timetable'],
    'صورة شاشة القفل': ['Image pour l’écran de verrouillage', 'Lock-screen image'],
    'حفظ أو مشاركة': ['Enregistrer ou partager', 'Save or share'],
    'تصدير لشاشة القفل': ['Exporter pour l’écran de verrouillage', 'Export for lock screen'],
    'تعذّر إنشاء الصورة': ['Impossible de créer l’image', 'Could not create the image'],
    'تم تجهيز الصورة للمشاركة أو الحفظ': ['Image prête à partager ou enregistrer', 'Image ready to share or save'],
    'تم حفظ الصورة في مجلد المستندات (Progress-Plus)': ['Image enregistrée dans Documents (Progress-Plus)', 'Image saved in Documents (Progress-Plus)'],
    'تمت مشاركة الصورة بنجاح': ['Image partagée avec succès', 'Image shared successfully'],
    'تم حفظ جدول الحصص كصورة لشاشة القفل': ['Emploi du temps enregistré comme image d’écran de verrouillage', 'Timetable saved as a lock-screen image'],
    'ناجح في السداسي بدون استدراك': ['Semestre validé sans rattrapage', 'Semester passed without retakes'],
    'إضافة مقياس': ['Ajouter un module', 'Add a module'],
    'الامتحان': ['Examen', 'Exam'],
    'المراقبة CC': ['Contrôle CC', 'CC assessment'],
    'المعامل': ['Coefficient', 'Coefficient'],
    'مقياس': ['Module', 'Module'],
    'تقديم طعن': ['Déposer un recours', 'Submit an appeal'],
    'خطأ في رصد النقطة': ['Erreur de saisie de la note', 'Grade recording error'],
    'غياب النقطة': ['Note manquante', 'Missing grade'],
    'إرسال الطعن': ['Envoyer le recours', 'Send appeal'],
    'تم إرسال الطعن بنجاح': ['Recours envoyé avec succès', 'Appeal sent successfully'],
    'تعذّر إرسال الطعن': ['Impossible d’envoyer le recours', 'Could not send the appeal'],
    'بيانات التسجيل غير مكتملة': ['Données d’inscription incomplètes', 'Enrolment data is incomplete'],
    'تنبيه: تبقّى لك غياب واحد فقط قبل الإقصاء': ['Attention : il ne vous reste qu’une absence avant l’exclusion', 'Warning: only one absence left before exclusion'],
    'تحذير: بلغت 3 غيابات في هذا المقياس': ['Avertissement : 3 absences atteintes dans ce module', 'Warning: you have reached 3 absences in this module'],
    'إضافة حصة': ['Ajouter un cours', 'Add a class'],
    'اسم المقياس': ['Nom du module', 'Module name'],
    'النوع': ['Type', 'Type'],
    'محاضرة': ['Cours magistral', 'Lecture'],
    'البداية': ['Début', 'Start'],
    'القاعة': ['Salle', 'Room'],
    'حفظ': ['Enregistrer', 'Save'],
    'تمت إضافة الحصة': ['Cours ajouté', 'Class added'],

    // Meals
    'حجز يدوي': ['Réservation manuelle', 'Manual booking'],
    'حجز تلقائي': ['Réservation automatique', 'Automatic booking'],
    'اختر الأيام (حتى 7 أيام دفعة واحدة)': ['Choisissez les jours (jusqu’à 7 jours à la fois)', 'Choose days (up to 7 days at once)'],
    'تحديد 7 أيام': ['Sélectionner 7 jours', 'Select 7 days'],
    'يوم واحد فقط': ['Un seul jour', 'One day only'],
    'تحديث المطاعم': ['Actualiser les restaurants', 'Refresh restaurants'],
    'تأكيد الحجز': ['Confirmer la réservation', 'Confirm booking'],
    'تفعيل الحجز التلقائي': ['Activer la réservation automatique', 'Enable automatic booking'],
    'يحجز وجباتك تلقائياً في الخلفية حتى 7 أيام': ['Réserve vos repas automatiquement en arrière-plan jusqu’à 7 jours', 'Automatically books your meals in the background up to 7 days ahead'],
    'مدة الدفعة (الأقصى 7)': ['Durée du lot (max. 7)', 'Batch length (max 7)'],
    'يوم واحد': ['Un jour', 'One day'],
    'يومان': ['Deux jours', 'Two days'],
    'يومان متتاليان': ['2 jours consécutifs', '2 consecutive days'],
    '3 أيام متتالية': ['3 jours consécutifs', '3 consecutive days'],
    '4 أيام متتالية': ['4 jours consécutifs', '4 consecutive days'],
    '5 أيام متتالية': ['5 jours consécutifs', '5 consecutive days'],
    '6 أيام متتالية': ['6 jours consécutifs', '6 consecutive days'],
    '7 أيام كاملة': ['7 jours complets', 'Full 7 days'],
    'التجديد التلقائي عند': ['Renouvellement automatique quand', 'Auto-renew when'],
    'نفاد الحجوزات': ['les réservations sont épuisées', 'bookings run out'],
    'بقاء يوم واحد': ['il reste un jour', 'one day remains'],
    'بقاء يومين': ['il reste deux jours', 'two days remain'],
    'بقاء 3 أيام': ['il reste 3 jours', '3 days remain'],
    'بقاء 4 أيام': ['il reste 4 jours', '4 days remain'],
    'بقاء 5 أيام': ['il reste 5 jours', '5 days remain'],
    'بقاء 6 أيام': ['il reste 6 jours', '6 days remain'],
    'نسخ لأحد–خميس': ['Copier vers dim.–jeu.', 'Copy to Sun–Thu'],
    'نسخ لكل الأيام': ['Copier vers tous les jours', 'Copy to all days'],
    'حجز الدفعة الآن': ['Réserver le lot maintenant', 'Book the batch now'],
    'حجوزاتي': ['Mes réservations', 'My reservations'],
    'لا توجد حجوزات قادمة': ['Aucune réservation à venir', 'No upcoming reservations'],
    'إلغاء': ['Annuler', 'Cancel'],
    'إلغاء الحجز': ['Annuler la réservation', 'Cancel reservation'],
    'هل تريد إلغاء حجز هذه الوجبة؟': ['Voulez-vous annuler la réservation de ce repas ?', 'Do you want to cancel this meal reservation?'],
    'تم إلغاء الحجز': ['Réservation annulée', 'Reservation cancelled'],
    'تعذّر إلغاء الحجز': ['Impossible d’annuler la réservation', 'Could not cancel the reservation'],
    'تذكرة الوجبة': ['Ticket repas', 'Meal ticket'],
    'وجبة': ['Repas', 'Meal'],
    'فطور الصباح': ['Petit-déjeuner', 'Breakfast'],
    'فطور': ['Petit-déjeuner', 'Breakfast'],
    'وجبة الغداء': ['Déjeuner', 'Lunch'],
    'غداء': ['Déjeuner', 'Lunch'],
    'وجبة العشاء': ['Dîner', 'Dinner'],
    'عشاء': ['Dîner', 'Dinner'],
    'مطعم جامعي': ['Restaurant universitaire', 'University restaurant'],
    'خدمة الإطعام غير متاحة لهذا الحساب': ['Service de restauration indisponible pour ce compte', 'Catering service is not available for this account'],
    'اختر وجبة واحدة على الأقل': ['Choisissez au moins un repas', 'Choose at least one meal'],
    'اختر المطعم أولاً أو اضغط على تحديث المطاعم': ['Choisissez d’abord le restaurant ou appuyez sur « Actualiser les restaurants »', 'Choose a restaurant first or tap “Refresh restaurants”'],
    'فشل الحجز': ['Échec de la réservation', 'Booking failed'],
    'تم نسخ البرنامج': ['Programme copié', 'Schedule copied'],
    'جاري تحميل المطاعم...': ['Chargement des restaurants…', 'Loading restaurants…'],
    'لا توجد مطاعم متاحة — اضغط تحديث': ['Aucun restaurant disponible — appuyez sur Actualiser', 'No restaurants available — tap Refresh'],
    'جاري جلب قائمة المطاعم المتاحة (الإقامة والجامعة)...': ['Récupération des restaurants disponibles (résidence et université)…', 'Fetching available restaurants (residence and university)…'],
    'لم يتم تحميل أماكن الإطعام بعد — اضغط على «تحديث المطاعم»': ['Les restaurants ne sont pas encore chargés — appuyez sur « Actualiser les restaurants »', 'Restaurants not loaded yet — tap “Refresh restaurants”'],
    'تعذّر تحديد ولاية التسجيل لجلب المطاعم': ['Impossible de déterminer la wilaya d’inscription pour récupérer les restaurants', 'Could not determine the registration wilaya to fetch restaurants'],
    'لم ترجع خدمة ONOU مطاعم متاحة حالياً لولايتك': ['Le service ONOU n’a renvoyé aucun restaurant disponible pour votre wilaya', 'ONOU returned no available restaurants for your wilaya'],
    'تعذّر جلب قائمة المطاعم من خادم ONOU': ['Impossible de récupérer les restaurants depuis le serveur ONOU', 'Could not fetch restaurants from the ONOU server'],
    'لا توجد مطاعم متاحة للحجز حالياً': ['Aucun restaurant disponible pour réserver actuellement', 'No restaurants available for booking right now'],
    'تعذّر الاتصال بخدمة الإطعام': ['Impossible de se connecter au service de restauration', 'Could not connect to the catering service'],
    'حجز الوجبات التلقائي': ['Réservation automatique des repas', 'Automatic meal booking'],
    'تعذّر حجز الوجبات': ['Impossible de réserver les repas', 'Could not book the meals'],

    // Transport
    'ابحث عن خط أو محطة...': ['Rechercher une ligne ou une station…', 'Search for a line or stop…'],
    'بحث': ['Rechercher', 'Search'],
    'الكل': ['Toutes', 'All'],
    'المحفوظة': ['Favoris', 'Saved'],
    'خط': ['Ligne', 'Line'],
    'خط نقل': ['Ligne de transport', 'Transport line'],
    'جاري البحث وجلب أوقات الانطلاق الرسمية...': ['Recherche et récupération des horaires officiels…', 'Searching and fetching official departure times…'],
    'لا توجد خطوط محفوظة بعد': ['Aucune ligne favorite pour le moment', 'No saved lines yet'],
    'ابحث عن خط جامعي أو أضف خطك الخاص': ['Recherchez une ligne universitaire ou ajoutez la vôtre', 'Search for a university line or add your own'],
    'أوقات الانطلاق غير متوفرة من الخادم — يمكنك إضافة خطك يدوياً بأوقاتك': ['Horaires indisponibles depuis le serveur — vous pouvez ajouter votre ligne manuellement', 'Departure times unavailable from the server — you can add your line manually'],
    'لم يتم العثور على خطوط مطابقة': ['Aucune ligne correspondante trouvée', 'No matching lines found'],
    'تعذّر البحث في خطوط النقل': ['Impossible de rechercher les lignes de transport', 'Could not search transport lines'],
    'إضافة خط نقل': ['Ajouter une ligne de transport', 'Add a transport line'],
    'الرمز': ['Code', 'Code'],
    'اسم الخط': ['Nom de la ligne', 'Line name'],
    'المحطات (مفصولة بفاصلة)': ['Stations (séparées par des virgules)', 'Stops (comma-separated)'],
    'الأوقات (مثال: 07:30, 08:15)': ['Horaires (ex. : 07:30, 08:15)', 'Times (e.g. 07:30, 08:15)'],
    'تمت إضافة الخط': ['Ligne ajoutée', 'Line added'],
    'الحافلة': ['Bus', 'Bus'],

    // Account / settings
    'الاسم': ['Nom', 'Name'],
    'الميدان': ['Domaine', 'Field'],
    'الفرع': ['Filière', 'Major'],
    'المستوى': ['Niveau', 'Level'],
    'السنة الجامعية': ['Année universitaire', 'Academic year'],
    'تاريخ ومكان الميلاد': ['Date et lieu de naissance', 'Date and place of birth'],
    'المظهر': ['Apparence', 'Appearance'],
    'الوضع': ['Mode', 'Mode'],
    'فاتح': ['Clair', 'Light'],
    'داكن': ['Sombre', 'Dark'],
    'حسب النظام': ['Système', 'System'],
    'اللون الرئيسي': ['Couleur principale', 'Main colour'],
    'تنبيهات الهاتف': ['Notifications du téléphone', 'Phone notifications'],
    'تعمل في الخلفية للنقاط، الامتحانات، الحصص والإطعام': ['Fonctionnent en arrière-plan pour les notes, examens, cours et repas', 'Work in the background for grades, exams, classes and meals'],
    'تذكير قبل بداية الحصة': ['Rappel avant le début du cours', 'Reminder before class starts'],
    'قبل ساعة': ['Une heure avant', 'One hour before'],
    'ساعة': ['heure', 'hour'],
    'دقيقة': ['minutes', 'minutes'],
    'إذن الإشعارات': ['Autorisation des notifications', 'Notification permission'],
    'جاري الفحص...': ['Vérification…', 'Checking…'],
    'مسموح': ['Autorisé', 'Allowed'],
    'مرفوض': ['Refusé', 'Denied'],
    'غير محدد': ['Non défini', 'Not set'],
    'متصفح': ['Navigateur', 'Browser'],
    'المنبهات الدقيقة (Android 14)': ['Alarmes exactes (Android 14)', 'Exact alarms (Android 14)'],
    'تفعيل الآن': ['Activer maintenant', 'Enable now'],
    'الدعم والمعلومات': ['Aide et informations', 'Support and information'],
    'التحقق من التحديثات': ['Vérifier les mises à jour', 'Check for updates'],
    'تسجيل الخروج': ['Déconnexion', 'Log out'],
    'خروج': ['Sortir', 'Log out'],
    'هل تريد تسجيل الخروج ومسح بيانات الجلسة من الجهاز؟': ['Voulez-vous vous déconnecter et effacer les données de session de l’appareil ?', 'Do you want to log out and clear session data from this device?'],
    'تأكيد': ['Confirmer', 'Confirm'],
    'مسح': ['Effacer', 'Clear'],
    'لا توجد إشعارات جديدة': ['Aucune nouvelle notification', 'No new notifications'],
    'تم تفعيل تنبيهات الهاتف': ['Notifications du téléphone activées', 'Phone notifications enabled'],
    'يرجى السماح بالإشعارات من إعدادات الهاتف': ['Veuillez autoriser les notifications dans les réglages du téléphone', 'Please allow notifications in your phone settings'],
    'تم إيقاف تنبيهات الهاتف': ['Notifications du téléphone désactivées', 'Phone notifications disabled'],
    'سيصلك التذكير قبل ساعة من الحصة': ['Vous serez rappelé une heure avant le cours', 'You will be reminded one hour before class'],
    'افتح إعدادات التطبيق ← المنبهات والتذكيرات': ['Ouvrez les réglages de l’application ← Alarmes et rappels', 'Open app settings ← Alarms and reminders'],
    'افتح إعدادات الهاتف ← التطبيقات ← Progress Plus ← المنبهات والتذكيرات': ['Ouvrez Réglages ← Applications ← Progress Plus ← Alarmes et rappels', 'Open Settings ← Apps ← Progress Plus ← Alarms and reminders'],

    // Sync / errors / updater
    'تم تحديث البيانات بنجاح': ['Données mises à jour avec succès', 'Data updated successfully'],
    'تعذّر تحديث البيانات': ['Impossible de mettre à jour les données', 'Could not update data'],
    'تعذّر الاتصال': ['Connexion impossible', 'Connection failed'],
    'نطاق غير مصرح به': ['Domaine non autorisé', 'Unauthorised domain'],
    'تعذّر جلب السنة الجامعية': ['Impossible de récupérer l’année universitaire', 'Could not fetch the academic year'],
    'جاري التحقق من التحديثات...': ['Vérification des mises à jour…', 'Checking for updates…'],
    'تحديث إجباري مطلوب': ['Mise à jour obligatoire requise', 'Required update'],
    'يتوفر إصدار جديد يتضمن إصلاحات وتحسينات ضرورية لاستمرار عمل التطبيق.': ['Une nouvelle version est disponible avec des correctifs et améliorations nécessaires au fonctionnement de l’application.', 'A new version is available with fixes and improvements required for the app to keep working.'],
    'تحديث التطبيق الآن': ['Mettre à jour maintenant', 'Update the app now'],
    'إعادة التحقق': ['Revérifier', 'Check again'],
    'تحديث جديد متوفر': ['Nouvelle mise à jour disponible', 'New update available'],
    'يتوفر إصدار جديد من Progress Plus مع تحسينات في الأداء والتجربة.': ['Une nouvelle version de Progress Plus est disponible avec des améliorations de performance et d’expérience.', 'A new version of Progress Plus is available with performance and experience improvements.'],
    'لاحقاً': ['Plus tard', 'Later'],
    'تحميل التحديث': ['Télécharger la mise à jour', 'Download update'],
    'التحديثات على iOS تتم عبر TestFlight أو App Store': ['Sur iOS, les mises à jour passent par TestFlight ou l’App Store', 'On iOS, updates come via TestFlight or the App Store'],
    'تعذّر التحقق من التحديثات — تأكد من الاتصال بالإنترنت': ['Impossible de vérifier les mises à jour — vérifiez votre connexion Internet', 'Could not check for updates — check your internet connection'],
    'تصميم WebEtu الجديد، الوضع الداكن الأسود، وثلاث لغات: العربية والفرنسية والإنجليزية.': ['Nouveau design WebEtu, mode sombre noir et trois langues : arabe, français et anglais.', 'New WebEtu design, black dark mode, and three languages: Arabic, French and English.'],

    // Notifications (JS-scheduled)
    'تنبيهات Progress Plus': ['Notifications Progress Plus', 'Progress Plus notifications'],
    'تنبيهات الحصص، الحافلات، الامتحانات، النقاط، والكشوف': ['Notifications des cours, bus, examens, notes et relevés', 'Class, bus, exam, grade and transcript notifications'],
    'إذن الإشعارات مرفوض — فعّله من إعدادات الهاتف': ['Autorisation des notifications refusée — activez-la dans les réglages du téléphone', 'Notification permission denied — enable it in phone settings'],
    'التنبيهات المحلية تعمل داخل تطبيق Android المثبّت': ['Les notifications locales fonctionnent dans l’application Android installée', 'Local notifications work inside the installed Android app'],
    'يعمل اختبار المنبه الخلفي داخل تطبيق Android المثبّت فقط': ['Le test d’alarme en arrière-plan fonctionne uniquement dans l’application Android installée', 'The background alarm test only works inside the installed Android app'],
    'اختبار التذكير المجدول — Progress Plus': ['Test de rappel programmé — Progress Plus', 'Scheduled reminder test — Progress Plus'],
    'المنبهات تعمل بنجاح حتى مع إغلاق التطبيق أو قفل الشاشة': ['Les alarmes fonctionnent même application fermée ou écran verrouillé', 'Alarms work even when the app is closed or the screen is locked'],
    'نقطة امتحان جديدة': ['Nouvelle note d’examen', 'New exam grade'],
    'نقطة مراقبة مستمرة': ['Note de contrôle continu', 'Continuous assessment grade'],
    'نقاط جديدة في PROGRES': ['Nouvelles notes dans PROGRES', 'New grades in PROGRES'],
    'تم قبول الطعن': ['Recours accepté', 'Appeal accepted'],
    'تحديث كشف النقاط': ['Mise à jour du relevé de notes', 'Transcript update'],
    'صدور/تحديث الكشف السنوي': ['Publication/mise à jour du relevé annuel', 'Annual transcript published/updated'],
    'تحديث في كشوف النقاط': ['Mise à jour des relevés de notes', 'Transcript updates'],
    'تحديث روزنامة الامتحانات': ['Mise à jour du calendrier des examens', 'Exam schedule update'],
    'تحديث جدول الحصص': ['Mise à jour de l’emploi du temps', 'Timetable update'],
    'طرأ تغيير على توقيت الحصص الرسمي وتم تحديث التذكيرات': ['L’emploi du temps officiel a changé et les rappels ont été mis à jour', 'The official timetable changed and reminders were updated'],
    'تسجيل غياب إداري جديد': ['Nouvelle absence administrative enregistrée', 'New administrative absence recorded'],
    'تنبيه إقصاء إداري': ['Alerte d’exclusion administrative', 'Administrative exclusion alert'],
    'تحديث الديون الأكاديمية': ['Mise à jour des dettes académiques', 'Academic debts update'],
    'تحديث تبرئة الذمة (Quitus)': ['Mise à jour du quitus', 'Clearance (Quitus) update'],
    'تم تغيير حالة إحدى مصالح تبرئة الذمة': ['L’état d’un service de quitus a changé', 'A clearance service status changed'],

    // Days / months / ordinals
    'الأحد': ['Dimanche', 'Sunday'],
    'الإثنين': ['Lundi', 'Monday'],
    'الثلاثاء': ['Mardi', 'Tuesday'],
    'الأربعاء': ['Mercredi', 'Wednesday'],
    'الخميس': ['Jeudi', 'Thursday'],
    'الجمعة': ['Vendredi', 'Friday'],
    'السبت': ['Samedi', 'Saturday'],
    'أحد': ['Dim', 'Sun'],
    'إثن': ['Lun', 'Mon'],
    'ثلا': ['Mar', 'Tue'],
    'أرب': ['Mer', 'Wed'],
    'خمي': ['Jeu', 'Thu'],
    'جمع': ['Ven', 'Fri'],
    'سبت': ['Sam', 'Sat'],
    'جانفي': ['janvier', 'January'],
    'فيفري': ['février', 'February'],
    'مارس': ['mars', 'March'],
    'أفريل': ['avril', 'April'],
    'ماي': ['mai', 'May'],
    'جوان': ['juin', 'June'],
    'جويلية': ['juillet', 'July'],
    'أوت': ['août', 'August'],
    'سبتمبر': ['septembre', 'September'],
    'أكتوبر': ['octobre', 'October'],
    'نوفمبر': ['novembre', 'November'],
    'ديسمبر': ['décembre', 'December'],
    'الأول': ['1', '1'],
    'الثاني': ['2', '2'],
    'الثالث': ['3', '3'],
    'الرابع': ['4', '4'],
    'الخامس': ['5', '5'],
    'السادس': ['6', '6'],
    'أيام': ['jours', 'days'],
    'بعد': ['Dans', 'In'],
    'سا': ['h', 'h'],
    'رصيداً': ['crédits', 'credits'],
    'معامل': ['Coefficient', 'Coefficient'],
    'مطعم': ['Restaurant', 'Restaurant'],
    'سداسي': ['Semestre', 'Semester'],
    'سجل': ['enregistrement', 'record'],
    'قبل': ['avant', 'before'],
    'الانطلاق': ['Départ', 'Departure'],
    'حصة بعد': ['Cours dans', 'Class in'],
    'بعد 10 دقائق': ['dans 10 minutes', 'in 10 minutes'],
    'الاحد': ['Dimanche', 'Sunday'],
    'الاثنين': ['Lundi', 'Monday'],
    'الاربعاء': ['Mercredi', 'Wednesday']
  };

  // [regex, French template, English template]; {1}.. are captures,
  // each capture is itself translated when it matches the dictionary.
  var PATTERNS = [
    [/^صباح الخير،\s*(.+)$/, 'Bonjour, {1}', 'Good morning, {1}'],
    [/^مساء الخير،\s*(.+)$/, 'Bonsoir, {1}', 'Good evening, {1}'],
    [/^طاب مساؤك،\s*(.+)$/, 'Bonne soirée, {1}', 'Good evening, {1}'],
    [/^بعد (\d+) د$/, 'Dans {1} min', 'In {1} min'],
    [/^بعد (\d+) سا (\d+) د$/, 'Dans {1} h {2} min', 'In {1} h {2} min'],
    [/^بعد (\d+) سا$/, 'Dans {1} h', 'In {1} h'],
    [/^(\d+) رصيداً$/, '{1} crédits', '{1} credits'],
    [/^الإطعام \((\d+)\/7 أيام\)$/, 'Repas ({1}/7 jours)', 'Meals ({1}/7 days)'],
    [/^(\d+) وجبة$/, '{1} repas', '{1} meals'],
    [/^تم حجز (\d+) وجبة بنجاح في الخلفية$/, '{1} repas réservés avec succès en arrière-plan', '{1} meals booked successfully in the background'],
    [/^تم حجز (\d+) وجبة بنجاح$/, '{1} repas réservés avec succès', '{1} meals booked successfully'],
    [/^تم حجز (\d+) وجبة$/, '{1} repas réservés', '{1} meals booked'],
    [/^تأكيد الحجز \((.+)\)$/, 'Confirmer la réservation ({1})', 'Confirm booking ({1})'],
    [/^تم تأكيد الحجز \((.+)\)$/, 'Réservation confirmée ({1})', 'Booking confirmed ({1})'],
    [/^(\d+) أيام$/, '{1} jours', '{1} days'],
    [/^تم تحديث المطاعم \((\d+)\)$/, 'Restaurants mis à jour ({1})', 'Restaurants updated ({1})'],
    [/^مطعم #(.+)$/, 'Restaurant #{1}', 'Restaurant #{1}'],
    [/^معامل (.+)$/, 'Coeff. {1}', 'Coefficient {1}'],
    [/^غياب (\d+)\/3$/, 'Absences {1}/3', 'Absences {1}/3'],
    [/^لا توجد حصص يوم (.+)$/, 'Aucun cours le {1}', 'No classes on {1}'],
    [/^حصة بعد (.+):\s*(.+)$/, 'Cours dans {1} : {2}', 'Class in {1}: {2}'],
    [/^الحافلة (.+) بعد 10 دقائق$/, 'Bus {1} dans 10 minutes', 'Bus {1} in 10 minutes'],
    [/^امتحان غداً:\s*(.+)$/, 'Examen demain : {1}', 'Exam tomorrow: {1}'],
    [/^امتحان بعد ساعة:\s*(.+)$/, 'Examen dans une heure : {1}', 'Exam in one hour: {1}'],
    [/^تم رصد (\d+) تحديثات جديدة — افتح التطبيق للتفاصيل$/, '{1} nouvelles mises à jour détectées — ouvrez l’application pour les détails', '{1} new updates detected — open the app for details'],
    [/^تم نشر أو تعديل (\d+) موعد امتحان$/, '{1} dates d’examen publiées ou modifiées', '{1} exam dates published or changed'],
    [/^إجمالي الغيابات المسجلة:\s*(\d+)$/, 'Total des absences enregistrées : {1}', 'Total recorded absences: {1}'],
    [/^تم تسجيل حالة إقصاء جديدة \((\d+)\)$/, 'Nouvelle exclusion enregistrée ({1})', 'New exclusion recorded ({1})'],
    [/^عدد المقاييس:\s*(\d+)$/, 'Nombre de modules : {1}', 'Number of modules: {1}'],
    [/^تمت مراجعة نقطة المراقبة:\s*(.+)$/, 'Note de contrôle révisée : {1}', 'Assessment grade reviewed: {1}'],
    [/^تمت مراجعة نقطة (.+)$/, 'Note révisée : {1}', 'Grade reviewed: {1}'],
    [/^سيصلك التذكير قبل (\d+) دقيقة من الحصة$/, 'Vous serez rappelé {1} minutes avant le cours', 'You will be reminded {1} minutes before class'],
    [/^قبل (\d+) دقيقة$/, '{1} minutes avant', '{1} minutes before'],
    [/^(\d+) د$/, '{1} min', '{1} min'],
    [/^مقياس (\d+)$/, 'Module {1}', 'Module {1}'],
    [/^معدل الاستدراك المطلوب للنجاح \((\d+) مقياس\)$/, 'Moyenne de rattrapage requise pour réussir ({1} modules)', 'Retake average needed to pass ({1} modules)'],
    [/^تحتاج ([\d.]+) نقطة معامَل لبلوغ 10\.00$/, 'Il vous faut {1} points pondérés pour atteindre 10,00', 'You need {1} weighted points to reach 10.00'],
    [/^أنت تستخدم أحدث إصدار متوفر \(v(.+)\)$/, 'Vous utilisez la dernière version disponible (v{1})', 'You are using the latest available version (v{1})'],
    [/^أنت تستخدم أحدث إصدار \(v(.+)\)$/, 'Vous utilisez la dernière version (v{1})', 'You are using the latest version (v{1})'],
    [/^الإصدار الحالي: v(.+)$/, 'Version actuelle : v{1}', 'Current version: v{1}'],
    [/^الإصدار الحالي v(.+)$/, 'Version actuelle v{1}', 'Current version v{1}'],
    [/^خطأ في الخادم \((\d+)\)$/, 'Erreur du serveur ({1})', 'Server error ({1})'],
    [/^تعذّر الاتصال بالخادم:\s*(.+)$/, 'Impossible de se connecter au serveur : {1}', 'Could not connect to the server: {1}'],
    [/^جميع الوجبات للأيام الـ\s*(\d+) القادمة محجوزة مسبقاً$/, 'Tous les repas des {1} prochains jours sont déjà réservés', 'All meals for the next {1} days are already booked'],
    [/^(.+) · الانطلاق (.+)$/, '{1} · Départ {2}', '{1} · Departs {2}'],
    [/^(.+) • الانطلاق (.+)$/, '{1} • Départ {2}', '{1} • Departs {2}'],
    [/^(.+) • المعدل (.+)$/, '{1} • Moyenne {2}', '{1} • Average {2}'],
    [/^غياب • (.+)$/, 'Absence • {1}', 'Absence • {1}'],
    [/^إقصاء • (.+)$/, 'Exclusion • {1}', 'Exclusion • {1}'],
    [/^(\d+) سجل$/, '{1} enregistrements', '{1} records'],
    [/^السداسي (.+)$/, 'Semestre {1}', 'Semester {1}'],
    [/^(.+) • (\d{4}-\d{2}-\d{2})$/, '{1} • {2}', '{1} • {2}'],
    [/^(\d+) دقيقة$/, '{1} minutes', '{1} minutes'],
    [/^(\d+) دقائق$/, '{1} minutes', '{1} minutes'],
    [/^(\d+) أيام متتالية$/, '{1} jours consécutifs', '{1} consecutive days'],
    [/^(\d+) أيام كاملة$/, '{1} jours complets', '{1} full days']
  ];

  // Phrases replaced inside composite strings (dates, meal rows, ...).
  var PHRASES = [
    'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت',
    'جانفي', 'فيفري', 'مارس', 'أفريل', 'جوان', 'جويلية', 'أوت', 'سبتمبر',
    'أكتوبر', 'نوفمبر', 'ديسمبر', 'مارس', 'ماي',
    'فطور الصباح', 'وجبة الغداء', 'وجبة العشاء', 'فطور', 'غداء', 'عشاء',
    'المعدل العام', 'المعدل', 'غداً', 'اليوم'
  ];

  function hasArabic(s) { return /[\u0600-\u06FF]/.test(String(s || '')); }
  function langIndex() { return current === 'fr' ? 0 : 1; }

  function translateCore(core) {
    if (!hasArabic(core)) return core;
    var idx = langIndex();
    if (Object.prototype.hasOwnProperty.call(DICT, core)) return DICT[core][idx];
    for (var i = 0; i < PATTERNS.length; i++) {
      var m = core.match(PATTERNS[i][0]);
      if (m) {
        var tpl = PATTERNS[i][idx + 1];
        return tpl.replace(/\{(\d+)\}/g, function (_, n) {
          var cap = m[Number(n)] || '';
          return hasArabic(cap) ? translateCore(cap.trim()) : cap;
        });
      }
    }
    var out = core;
    var sorted = PHRASES.slice().sort(function (a, b) { return b.length - a.length; });
    for (var j = 0; j < sorted.length; j++) {
      var phrase = sorted[j];
      if (DICT[phrase]) {
        var re = new RegExp('(^|\\s)' + phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$|[،.:؛])', 'g');
        out = out.replace(re, function (_, pre) { return pre + DICT[phrase][idx]; });
      }
    }
    return out;
  }

  function translateText(str) {
    var s = String(str == null ? '' : str);
    if (current === 'ar' || !hasArabic(s)) return s;
    var lead = s.match(/^\s*/)[0];
    var trail = s.match(/\s*$/)[0];
    var core = s.trim().replace(/\s+/g, ' ');
    return lead + translateCore(core) + trail;
  }

  // ---- DOM translation with original-text tracking ----
  var textOriginals = new WeakMap();
  var attrOriginals = new WeakMap();
  var trackedText = new Set();
  var trackedEls = new Set();
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  var observer = null;
  var applying = false;

  function isSkipped(node) {
    var el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return true;
    if (el.closest('script, style, .official-face, [data-no-i18n]')) return true;
    return false;
  }

  function processTextNode(node) {
    if (isSkipped(node)) return;
    var cur = node.nodeValue || '';
    var original = textOriginals.get(node);
    if (original === undefined || (cur !== original && cur !== translateText(original))) {
      // First sight, or app code replaced the text: adopt as new original.
      if (!hasArabic(cur) && current !== 'ar' && original !== undefined && cur === translateText(original)) {
        // keep original
      } else {
        original = cur;
        textOriginals.set(node, original);
        trackedText.add(node);
      }
    }
    var next = translateText(original);
    if (node.nodeValue !== next) node.nodeValue = next;
  }

  function processElementAttrs(el) {
    if (isSkipped(el)) return;
    var store = attrOriginals.get(el);
    if (!store) { store = {}; attrOriginals.set(el, store); trackedEls.add(el); }
    ATTRS.forEach(function (attr) {
      if (!el.hasAttribute || !el.hasAttribute(attr)) return;
      var cur = el.getAttribute(attr) || '';
      var original = store[attr];
      if (original === undefined || (cur !== original && cur !== translateText(original))) {
        original = cur;
        store[attr] = original;
      }
      var next = translateText(original);
      if (cur !== next) el.setAttribute(attr, next);
    });
  }

  function scan(root) {
    if (!root || typeof document === 'undefined') return;
    applying = true;
    try {
      var scope = root.nodeType === 1 || root.nodeType === 9 ? root : document.body;
      if (scope.nodeType === 1) processElementAttrs(scope);
      var walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      var node;
      while ((node = walker.nextNode())) {
        if (node.nodeType === 3) processTextNode(node);
        else if (node.nodeType === 1) processElementAttrs(node);
      }
    } finally {
      applying = false;
    }
  }

  function restoreOriginals() {
    trackedText.forEach(function (node) {
      if (!node.isConnected) { trackedText.delete(node); return; }
      var original = textOriginals.get(node);
      if (original !== undefined && node.nodeValue !== original) node.nodeValue = original;
    });
    trackedEls.forEach(function (el) {
      if (!el.isConnected) { trackedEls.delete(el); return; }
      var store = attrOriginals.get(el) || {};
      Object.keys(store).forEach(function (attr) {
        if (el.getAttribute(attr) !== store[attr]) el.setAttribute(attr, store[attr]);
      });
    });
  }

  function updateLanguageButtons() {
    document.querySelectorAll('[data-action="set-language"]').forEach(function (btn) {
      var active = btn.getAttribute('data-val') === current;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function setLanguage(lang) {
    if (LANGS.indexOf(lang) === -1) lang = 'ar';
    current = lang;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (_) {}
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = 'Progress Plus';
    restoreOriginals();
    scan(document.body);
    updateLanguageButtons();
    return current;
  }

  function storedLanguage() {
    try {
      var v = localStorage.getItem(STORAGE_KEY);
      return LANGS.indexOf(v) !== -1 ? v : null;
    } catch (_) { return null; }
  }

  function startObserver() {
    if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
    observer = new MutationObserver(function (mutations) {
      if (applying) return;
      applying = true;
      try {
        mutations.forEach(function (mu) {
          if (mu.type === 'characterData') processTextNode(mu.target);
          else if (mu.type === 'attributes') processElementAttrs(mu.target);
          else if (mu.type === 'childList') {
            mu.addedNodes.forEach(function (n) {
              if (n.nodeType === 3) processTextNode(n);
              else if (n.nodeType === 1) scan(n);
            });
          }
        });
      } finally {
        applying = false;
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
  }

  global.WebetuI18n = {
    getLanguage: function () { return current; },
    storedLanguage: storedLanguage,
    setLanguage: setLanguage,
    translateText: translateText,
    scan: scan,
    languages: LANGS.slice(),
    _dict: DICT,
    _patterns: PATTERNS
  };

  // Apply the remembered language before the rest of the app boots.
  if (document.body) {
    setLanguage(storedLanguage() || 'ar');
    startObserver();
  } else {
    document.addEventListener('DOMContentLoaded', function () {
      setLanguage(storedLanguage() || 'ar');
      startObserver();
    });
  }
})(window);
