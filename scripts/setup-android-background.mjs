import fs from 'node:fs';
import path from 'node:path';

const androidAppDir = path.resolve('android/app');
const javaPkgDir = path.join(androidAppDir, 'src/main/java/dz/webetu/plus');
const gradlePath = path.join(androidAppDir, 'build.gradle');

if (!fs.existsSync(androidAppDir)) {
  console.error('android/app directory not found — run `npx cap add android` first.');
  process.exit(1);
}

fs.mkdirSync(javaPkgDir, { recursive: true });

// 1. Add AndroidX WorkManager dependency to android/app/build.gradle
if (fs.existsSync(gradlePath)) {
  let gradle = fs.readFileSync(gradlePath, 'utf8');
  const workDep = 'implementation "androidx.work:work-runtime:2.9.1"';
  if (!gradle.includes('androidx.work:work-runtime')) {
    gradle = gradle.replace(/dependencies\s*\{/, `dependencies {\n    ${workDep}`);
    fs.writeFileSync(gradlePath, gradle, 'utf8');
    console.log('Added androidx.work:work-runtime:2.9.1 to android/app/build.gradle');
  }
}

// 2. Write BackgroundSyncWorker.java (runs every 15 min via WorkManager even when app is closed)
const workerJava = `package dz.webetu.plus;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

public class BackgroundSyncWorker extends Worker {
    public static final String PREFS_NAME = "progress_plus_bg_sync";
    public static final String WORK_NAME = "progress_plus_bg_sync_work";
    private static final String CHANNEL_ID = "webetu_alerts";
    private static final String WEBETU_INFOS = "https://api-webetu.mesrs.dz/api/infos";
    private static final String DEFAULT_ONOU_BASE = "https://gs-api.onou.dz/api";
    private static final String HMAC_SECRET = "pUzHUW2WX54uCzhO8JC2eQ6g1Ol21upw";

    public BackgroundSyncWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        SharedPreferences prefs = getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String token = prefs.getString("token", "");
        String uuid = prefs.getString("uuid", "");
        if (token == null || token.isEmpty() || uuid == null || uuid.isEmpty()) {
            return Result.success();
        }

        boolean localNotifEnabled = prefs.getBoolean("localNotifEnabled", true);
        boolean autoMealsEnabled = prefs.getBoolean("autoMealsEnabled", false);
        if (!localNotifEnabled && !autoMealsEnabled) {
            return Result.success();
        }

        try {
            if (localNotifEnabled) {
                checkAcademicUpdates(prefs, token, uuid);
            }
        } catch (AuthExpiredException e) {
            return Result.success();
        } catch (Exception ignored) {
        }

        try {
            if (autoMealsEnabled) {
                runAutoMealBooking(prefs, token, uuid);
            }
        } catch (Exception ignored) {
        }

        return Result.success();
    }

    private static class AuthExpiredException extends Exception {}

    private static class HttpResp {
        final int status;
        final String body;
        HttpResp(int status, String body) {
            this.status = status;
            this.body = body;
        }
    }

    private boolean isTrustedUrl(String urlStr) {
        try {
            URL u = new URL(urlStr);
            if (!"https".equalsIgnoreCase(u.getProtocol())) return false;
            String host = u.getHost().toLowerCase(Locale.US);
            return host.equals("mesrs.dz") || host.endsWith(".mesrs.dz")
                || host.equals("onou.dz") || host.endsWith(".onou.dz");
        } catch (Exception e) {
            return false;
        }
    }

    private String hmacSha256Hex(String secret, String message) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] raw = mac.doFinal(message.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder(raw.length * 2);
        for (byte b : raw) {
            sb.append(String.format(Locale.US, "%02x", b & 0xff));
        }
        return sb.toString();
    }

    private HttpResp httpRequest(String method, String urlStr, String bodyStr, String authHeader) throws Exception {
        if (!isTrustedUrl(urlStr)) throw new SecurityException("Untrusted host");
        String ts = String.valueOf(System.currentTimeMillis() / 1000L);
        String nonce = UUID.randomUUID().toString();
        String payload = bodyStr != null ? bodyStr : "";
        String sig = hmacSha256Hex(HMAC_SECRET, ts + "|" + nonce + "|" + payload);

        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setRequestMethod(method);
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(15000);
        conn.setRequestProperty("Content-Type", "application/json");
        conn.setRequestProperty("Accept", "application/json, text/plain, */*");
        conn.setRequestProperty("User-Agent", "okhttp/4.12.0");
        conn.setRequestProperty("X-Timestamp", ts);
        conn.setRequestProperty("X-Nonce", nonce);
        conn.setRequestProperty("X-Signature", sig);
        if (authHeader != null && !authHeader.isEmpty()) {
            conn.setRequestProperty("authorization", authHeader);
        }

        if (bodyStr != null && !"GET".equalsIgnoreCase(method)) {
            conn.setDoOutput(true);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(bodyStr.getBytes(StandardCharsets.UTF_8));
            }
        }

        int status = conn.getResponseCode();
        InputStream is = (status >= 200 && status < 400) ? conn.getInputStream() : conn.getErrorStream();
        StringBuilder sb = new StringBuilder();
        if (is != null) {
            try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
            }
        }
        conn.disconnect();
        return new HttpResp(status, sb.toString());
    }

    private JSONArray getJsonArrayOrNull(String urlStr, String authHeader) throws Exception {
        HttpResp resp = httpRequest("GET", urlStr, null, authHeader);
        if (resp.status == 401 || resp.status == 403) throw new AuthExpiredException();
        if (resp.status < 200 || resp.status >= 300 || resp.body == null || resp.body.trim().isEmpty()) return null;
        String trimmed = resp.body.trim();
        if (trimmed.startsWith("[")) return new JSONArray(trimmed);
        return null;
    }

    private void checkAcademicUpdates(SharedPreferences prefs, String token, String uuid) throws Exception {
        String diaId = prefs.getString("diaId", "");
        if (diaId == null || diaId.isEmpty()) return;

        String ofId = prefs.getString("ofId", "");
        String nivId = prefs.getString("nivId", "");
        String encDia = URLEncoder.encode(diaId, "UTF-8");
        String encUuid = URLEncoder.encode(uuid, "UTF-8");

        JSONArray exams = getJsonArrayOrNull(WEBETU_INFOS + "/planningSession/dia/" + encDia + "/noteExamens", token);
        JSONArray cc = getJsonArrayOrNull(WEBETU_INFOS + "/controleContinue/dia/" + encDia + "/notesCC", token);
        JSONArray bilans = getJsonArrayOrNull(WEBETU_INFOS + "/bac/" + encUuid + "/dias/" + encDia + "/periode/bilans", token);
        JSONArray examSchedule = null;
        if (ofId != null && !ofId.isEmpty() && nivId != null && !nivId.isEmpty()) {
            String encOf = URLEncoder.encode(ofId, "UTF-8");
            String encNiv = URLEncoder.encode(nivId, "UTF-8");
            examSchedule = getJsonArrayOrNull(WEBETU_INFOS + "/Examens/" + encOf + "/niveau/" + encNiv + "/examens", token);
        }

        // 1. Grades diff (Exams + CC)
        JSONObject prevGrades = parseJsonObject(prefs.getString("gradeFingerprintsJson", "{}"));
        boolean hadPrevGrades = prevGrades.length() > 0;
        JSONObject nextGrades = copyJsonObject(prevGrades);
        List<String[]> gradeChanges = new ArrayList<>();

        if (exams != null) scanGrades(exams, "ex", prevGrades, nextGrades, hadPrevGrades, gradeChanges);
        if (cc != null) scanGrades(cc, "cc", prevGrades, nextGrades, hadPrevGrades, gradeChanges);

        emitGroupedNotifications(prefs, gradeChanges, "نقاط جديدة في PROGRES");

        // 2. Appeals diff
        JSONObject prevAppeals = parseJsonObject(prefs.getString("appealFingerprintsJson", "{}"));
        boolean hadPrevAppeals = prevAppeals.length() > 0;
        JSONObject nextAppeals = copyJsonObject(prevAppeals);

        if (exams != null) scanAppeals(prefs, exams, "ex", prevAppeals, nextAppeals, hadPrevAppeals);
        if (cc != null) scanAppeals(prefs, cc, "cc", prevAppeals, nextAppeals, hadPrevAppeals);

        // 3. Bilans & Exam Schedule diff
        JSONObject prevChanges = parseJsonObject(prefs.getString("changeFingerprintsJson", "{}"));
        boolean hadPrevChanges = prevChanges.length() > 0;
        JSONObject nextChanges = copyJsonObject(prevChanges);

        if (bilans != null) {
            List<String[]> bilanChanges = new ArrayList<>();
            for (int i = 0; i < bilans.length(); i++) {
                JSONObject b = bilans.optJSONObject(i);
                if (b == null) continue;
                String id = firstNonEmpty(b, "id", "periodeId", "periodeLibelleAr", "periodeLibelleFr");
                if (id.isEmpty()) continue;
                String moy = firstNonEmpty(b, "moyenne", "moyenneSn");
                String cred = firstNonEmpty(b, "creditAcquis", "credit");
                String dec = b.optString("typeDecisionLibelleAr", "");
                String sig = moy + "|" + cred + "|" + dec;
                String key = "bilan:" + id;
                nextChanges.put(key, sig);
                if (hadPrevChanges && !sig.equals(prevChanges.optString(key, ""))) {
                    String lbl = firstNonEmpty(b, "periodeLibelleAr", "periodeLibelleFr");
                    if (lbl.isEmpty()) lbl = "سداسي";
                    String body = lbl + (!moy.isEmpty() ? (" • المعدل " + moy) : "");
                    bilanChanges.add(new String[]{"تحديث كشف النقاط", body});
                }
            }
            emitGroupedNotifications(prefs, bilanChanges, "تحديث في كشوف النقاط");
        }

        if (examSchedule != null && examSchedule.length() > 0) {
            JSONArray sigArr = new JSONArray();
            for (int i = 0; i < examSchedule.length(); i++) {
                JSONObject ex = examSchedule.optJSONObject(i);
                if (ex == null) continue;
                JSONArray row = new JSONArray();
                row.put(firstNonEmpty(ex, "mcLibelleAr", "mcLibelleFr", "libelle"));
                String dt = firstNonEmpty(ex, "dateExamen", "date");
                row.put(dt.length() > 10 ? dt.substring(0, 10) : dt);
                String tm = firstNonEmpty(ex, "heureDebut", "heure");
                row.put(tm.length() > 5 ? tm.substring(0, 5) : tm);
                row.put(firstNonEmpty(ex, "salle", "refLieuDesignation"));
                sigArr.put(row);
            }
            String examSchedSig = sigArr.toString();
            nextChanges.put("examSched", examSchedSig);
            if (hadPrevChanges && !examSchedSig.equals(prevChanges.optString("examSched", ""))) {
                recordAndNotify(prefs, "تحديث روزنامة الامتحانات", "تم نشر أو تعديل " + examSchedule.length() + " موعد امتحان", true);
            }
        }

        prefs.edit()
            .putString("gradeFingerprintsJson", nextGrades.toString())
            .putString("appealFingerprintsJson", nextAppeals.toString())
            .putString("changeFingerprintsJson", nextChanges.toString())
            .apply();
    }

    private void scanGrades(JSONArray arr, String prefix, JSONObject prev, JSONObject next, boolean hadPrev, List<String[]> out) throws Exception {
        for (int i = 0; i < arr.length(); i++) {
            JSONObject item = arr.optJSONObject(i);
            if (item == null) continue;
            String id = firstNonEmpty(item, "id", "mcId", "rattachementMcId", "mcLibelleAr", "mcLibelleFr");
            String val = firstNonEmpty(item, "noteExamen", "note", "moyenne");
            if (id.isEmpty() || val.isEmpty()) continue;
            String key = prefix + ":" + id;
            next.put(key, val);
            if (hadPrev && !val.equals(prev.optString(key, ""))) {
                String label = firstNonEmpty(item, "mcLibelleAr", "mcLibelleFr", "rattachementMcMcLibelleAr");
                if (label.isEmpty()) label = "مقياس";
                String title = "ex".equals(prefix) ? "نقطة امتحان جديدة" : "نقطة مراقبة مستمرة";
                out.add(new String[]{title, label + ": " + val + "/20"});
            }
        }
    }

    private void scanAppeals(SharedPreferences prefs, JSONArray arr, String prefix, JSONObject prev, JSONObject next, boolean hadPrev) throws Exception {
        for (int i = 0; i < arr.length(); i++) {
            JSONObject item = arr.optJSONObject(i);
            if (item == null) continue;
            String id = firstNonEmpty(item, "id", "mcId", "rattachementMcId", "mcLibelleAr");
            if (id.isEmpty()) continue;
            boolean accepted = item.optBoolean("recoursAccorde", false);
            boolean pending = item.optBoolean("recoursDemande", false) || !item.optString("recoursEtat", "").isEmpty();
            String st = accepted ? "accepted" : (pending ? "pending" : "none");
            String key = prefix + ":" + id;
            next.put(key, st);
            String prevVal = prev.optString(key, "");
            if (hadPrev && !prevVal.isEmpty() && !prevVal.equals(st) && "accepted".equals(st)) {
                String label = firstNonEmpty(item, "mcLibelleAr", "mcLibelleFr");
                if (label.isEmpty()) label = "مقياس";
                String body = "cc".equals(prefix) ? ("تمت مراجعة نقطة المراقبة: " + label) : ("تمت مراجعة نقطة " + label);
                recordAndNotify(prefs, "تم قبول الطعن", body, true);
            }
        }
    }

    private void emitGroupedNotifications(SharedPreferences prefs, List<String[]> changes, String groupTitle) {
        if (changes.isEmpty()) return;
        if (changes.size() <= 2) {
            for (String[] ch : changes) {
                recordAndNotify(prefs, ch[0], ch[1], true);
            }
        } else {
            for (String[] ch : changes) {
                recordAndNotify(prefs, ch[0], ch[1], false);
            }
            postOsNotification(groupTitle, "تم رصد " + changes.size() + " تحديثات جديدة — افتح التطبيق للتفاصيل");
        }
    }

    private void runAutoMealBooking(SharedPreferences prefs, String progresToken, String uuid) throws Exception {
        String wilaya = prefs.getString("wilaya", "");
        String residence = prefs.getString("residence", "");
        if ((wilaya == null || wilaya.isEmpty()) && (residence == null || residence.isEmpty())) return;

        JSONObject autoMeals = parseJsonObject(prefs.getString("autoMealsJson", "{}"));
        String defaultDepot = autoMeals.optString("defaultDepotId", "");
        if (defaultDepot.isEmpty()) return;

        TimeZone tz = TimeZone.getTimeZone("Africa/Algiers");
        Calendar todayCal = Calendar.getInstance(tz);
        SimpleDateFormat isoFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        isoFmt.setTimeZone(tz);
        String todayISO = isoFmt.format(todayCal.getTime());

        String lastAutoDate = autoMeals.optString("lastAutoDate", "");
        if (todayISO.equals(lastAutoDate)) return;

        String onouBase = prefs.getString("onouBase", DEFAULT_ONOU_BASE);
        if (onouBase == null || onouBase.isEmpty() || !isTrustedUrl(onouBase)) onouBase = DEFAULT_ONOU_BASE;

        String onouToken = prefs.getString("onouToken", "");
        if (onouToken == null || onouToken.isEmpty()) {
            onouToken = loginOnou(onouBase, uuid, wilaya, residence, progresToken);
            if (onouToken != null && !onouToken.isEmpty()) {
                prefs.edit().putString("onouToken", onouToken).apply();
            }
        }

        JSONArray existingRes = fetchOnouReservations(onouBase, uuid, wilaya, residence, progresToken, onouToken);
        Set<String> futureDays = new HashSet<>();
        Set<String> existingKeys = new HashSet<>();

        if (existingRes != null) {
            for (int i = 0; i < existingRes.length(); i++) {
                JSONObject r = existingRes.optJSONObject(i);
                if (r == null) continue;
                String rawDt = firstNonEmpty(r, "date_reserve", "date");
                String dt = rawDt.length() >= 10 ? rawDt.substring(0, 10) : rawDt;
                if (dt.compareTo(todayISO) > 0) futureDays.add(dt);
                int mealId = extractMealId(r);
                if (!dt.isEmpty() && mealId > 0) existingKeys.add(dt + "_" + mealId);
            }
        }

        int renewThreshold = Math.min(6, Math.max(0, autoMeals.optInt("renewThreshold", 1)));
        if (futureDays.size() > renewThreshold) return;

        int batchDays = Math.min(7, Math.max(1, autoMeals.optInt("batchDays", 7)));
        JSONObject plan = autoMeals.optJSONObject("plan");
        if (plan == null) return;

        Map<String, List<String>> groups = new HashMap<>();
        Map<String, Object[]> groupMeta = new HashMap<>();

        for (int off = 1; off <= batchDays; off++) {
            Calendar d = (Calendar) todayCal.clone();
            d.add(Calendar.DAY_OF_MONTH, off);
            String iso = isoFmt.format(d.getTime());
            int jsDay = d.get(Calendar.DAY_OF_WEEK) - 1; // Sunday=0 .. Saturday=6
            JSONObject dayPlan = plan.optJSONObject(String.valueOf(jsDay));
            if (dayPlan == null) continue;

            for (int mId = 1; mId <= 3; mId++) {
                JSONObject slot = dayPlan.optJSONObject(String.valueOf(mId));
                if (slot == null || !slot.optBoolean("enabled", false)) continue;
                if (existingKeys.contains(iso + "_" + mId)) continue;
                String dep = slot.optString("depotId", "");
                if (dep.isEmpty()) dep = defaultDepot;
                if (dep.isEmpty()) continue;

                String gk = mId + "_" + dep;
                if (!groups.containsKey(gk)) {
                    groups.put(gk, new ArrayList<>());
                    groupMeta.put(gk, new Object[]{mId, parseNumOrString(dep)});
                }
                groups.get(gk).add(iso);
            }
        }

        if (groups.isEmpty()) return;

        if (onouToken == null || onouToken.isEmpty()) {
            onouToken = loginOnou(onouBase, uuid, wilaya, residence, progresToken);
            if (onouToken == null || onouToken.isEmpty()) return;
            prefs.edit().putString("onouToken", onouToken).apply();
        }

        int bookedCount = 0;
        for (Map.Entry<String, List<String>> entry : groups.entrySet()) {
            Object[] meta = groupMeta.get(entry.getKey());
            if (meta == null) continue;
            List<String> dates = entry.getValue();
            int limit = Math.min(7, dates.size());

            JSONArray details = new JSONArray();
            for (int i = 0; i < limit; i++) {
                JSONObject item = new JSONObject();
                item.put("date_reserve", dates.get(i));
                item.put("menu_type", meta[0]);
                item.put("idDepot", meta[1]);
                details.put(item.toString());
            }

            JSONObject body = buildOnouPayload(uuid, wilaya, residence, progresToken);
            body.put("details", details);

            HttpResp resp = httpRequest("POST", onouBase + "/reservemeal", body.toString(), "Bearer " + onouToken);
            if (resp.status == 401 || resp.status == 403) {
                onouToken = loginOnou(onouBase, uuid, wilaya, residence, progresToken);
                if (onouToken != null && !onouToken.isEmpty()) {
                    prefs.edit().putString("onouToken", onouToken).apply();
                    resp = httpRequest("POST", onouBase + "/reservemeal", body.toString(), "Bearer " + onouToken);
                }
            }
            if (resp.status >= 200 && resp.status < 300) {
                bookedCount += limit;
            }
        }

        if (bookedCount > 0) {
            autoMeals.put("lastAutoDate", todayISO);
            prefs.edit().putString("autoMealsJson", autoMeals.toString()).apply();
            recordAndNotify(prefs, "حجز الوجبات التلقائي", "تم حجز " + bookedCount + " وجبة بنجاح في الخلفية", true);
        }
    }

    private JSONObject buildOnouPayload(String uuid, String wilaya, String residence, String progresToken) throws Exception {
        JSONObject p = new JSONObject();
        p.put("uuid", uuid);
        p.put("wilaya", (wilaya != null && !wilaya.isEmpty()) ? parseNumOrString(wilaya) : JSONObject.NULL);
        p.put("residence", (residence != null && !residence.isEmpty()) ? parseNumOrString(residence) : JSONObject.NULL);
        p.put("token", progresToken);
        return p;
    }

    private Object parseNumOrString(String v) {
        try {
            return Long.parseLong(v.trim());
        } catch (Exception e) {
            return v.trim();
        }
    }

    private String loginOnou(String onouBase, String uuid, String wilaya, String residence, String progresToken) {
        try {
            JSONObject payload = buildOnouPayload(uuid, wilaya, residence, progresToken);
            HttpResp resp = httpRequest("POST", onouBase + "/loginpwebetu", payload.toString(), null);
            if (resp.status >= 200 && resp.status < 300 && resp.body != null) {
                JSONObject obj = new JSONObject(resp.body);
                String tok = obj.optString("token", "");
                if (tok.isEmpty() && obj.optJSONObject("data") != null) {
                    tok = obj.optJSONObject("data").optString("token", "");
                }
                return tok;
            }
        } catch (Exception ignored) {}
        return "";
    }

    private JSONArray fetchOnouReservations(String onouBase, String uuid, String wilaya, String residence, String progresToken, String onouToken) {
        try {
            StringBuilder qs = new StringBuilder();
            qs.append("uuid=").append(URLEncoder.encode(uuid, "UTF-8"));
            qs.append("&token=").append(URLEncoder.encode(progresToken, "UTF-8"));
            if (wilaya != null && !wilaya.isEmpty()) qs.append("&wilaya=").append(URLEncoder.encode(wilaya, "UTF-8"));
            if (residence != null && !residence.isEmpty()) qs.append("&residence=").append(URLEncoder.encode(residence, "UTF-8"));

            String[] tokens = new String[]{progresToken, onouToken};
            for (String tok : tokens) {
                if (tok == null || tok.isEmpty()) continue;
                HttpResp resp = httpRequest("GET", onouBase + "/meal-reservations/student?" + qs, null, "Bearer " + tok);
                if (resp.status >= 200 && resp.status < 300 && resp.body != null) {
                    String trimmed = resp.body.trim();
                    if (trimmed.startsWith("[")) return new JSONArray(trimmed);
                    if (trimmed.startsWith("{")) {
                        JSONObject obj = new JSONObject(trimmed);
                        if (obj.optJSONArray("data") != null) return obj.optJSONArray("data");
                        if (obj.optJSONObject("data") != null && obj.optJSONObject("data").optJSONArray("reservations") != null) {
                            return obj.optJSONObject("data").optJSONArray("reservations");
                        }
                        if (obj.optJSONArray("reservations") != null) return obj.optJSONArray("reservations");
                    }
                }
            }
        } catch (Exception ignored) {}
        return new JSONArray();
    }

    private int extractMealId(JSONObject r) {
        int direct = r.optInt("menu_type", r.optInt("mealId", r.optInt("type_repas", 0)));
        if (direct >= 1 && direct <= 3) return direct;
        String lbl = (r.optString("mealtype_fr", "") + " " + r.optString("mealtype_ar", "") + " " + r.optString("mealLabel", "")).toLowerCase(Locale.US);
        if (lbl.contains("petit") || lbl.contains("فطور")) return 1;
        if (lbl.contains("déjeuner") || lbl.contains("dejeuner") || lbl.contains("غداء")) return 2;
        if (lbl.contains("dîner") || lbl.contains("diner") || lbl.contains("عشاء")) return 3;
        return 0;
    }

    private void recordAndNotify(SharedPreferences prefs, String title, String body, boolean fireOs) {
        try {
            JSONArray q = new JSONArray(prefs.getString("pendingNotifsJson", "[]"));
            TimeZone tz = TimeZone.getTimeZone("Africa/Algiers");
            SimpleDateFormat hm = new SimpleDateFormat("HH:mm", Locale.US);
            hm.setTimeZone(tz);
            JSONObject item = new JSONObject();
            item.put("id", "bg_" + System.currentTimeMillis() + "_" + (int) (Math.random() * 9999));
            item.put("title", title);
            item.put("body", body);
            item.put("time", hm.format(Calendar.getInstance(tz).getTime()));
            item.put("read", false);
            q.put(item);
            prefs.edit().putString("pendingNotifsJson", q.toString()).apply();
        } catch (Exception ignored) {}

        if (fireOs) postOsNotification(title, body);
    }

    private void postOsNotification(String title, String body) {
        Context ctx = getApplicationContext();
        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(ctx, "android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "تنبيهات Progress Plus", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("تنبيهات الحصص، الحافلات، الامتحانات، النقاط، والحجز التلقائي");
            ch.enableLights(true);
            ch.setLightColor(Color.parseColor("#10B981"));
            ch.enableVibration(true);
            nm.createNotificationChannel(ch);
        }

        Intent intent = new Intent(ctx, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, intent, flags);

        int iconRes = ctx.getResources().getIdentifier("ic_stat_webetu", "drawable", ctx.getPackageName());
        if (iconRes == 0) iconRes = ctx.getApplicationInfo().icon;

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_ID)
            .setSmallIcon(iconRes)
            .setColor(Color.parseColor("#10B981"))
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi);

        int nid = (int) (60000 + (System.currentTimeMillis() % 30000));
        nm.notify(nid, builder.build());
    }

    private String firstNonEmpty(JSONObject obj, String... keys) {
        for (String k : keys) {
            if (obj.has(k) && !obj.isNull(k)) {
                String v = String.valueOf(obj.opt(k)).trim();
                if (!v.isEmpty() && !"null".equalsIgnoreCase(v)) return v;
            }
        }
        return "";
    }

    private JSONObject parseJsonObject(String raw) {
        try {
            return new JSONObject(raw != null && !raw.isEmpty() ? raw : "{}");
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private JSONObject copyJsonObject(JSONObject src) {
        JSONObject out = new JSONObject();
        try {
            Iterator<String> it = src.keys();
            while (it.hasNext()) {
                String k = it.next();
                out.put(k, src.opt(k));
            }
        } catch (Exception ignored) {}
        return out;
    }
}
`;

fs.writeFileSync(path.join(javaPkgDir, 'BackgroundSyncWorker.java'), workerJava, 'utf8');

// 3. Write BackgroundSyncPlugin.java (Capacitor Plugin bridge)
const pluginJava = `package dz.webetu.plus;

import android.content.Context;
import android.content.SharedPreferences;

import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name = "BackgroundSync")
public class BackgroundSyncPlugin extends Plugin {

    @PluginMethod
    public void configure(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(BackgroundSyncWorker.PREFS_NAME, Context.MODE_PRIVATE);

        String token = call.getString("token", "");
        String uuid = call.getString("uuid", "");
        boolean localNotifEnabled = Boolean.TRUE.equals(call.getBoolean("localNotifEnabled", true));
        boolean autoMealsEnabled = Boolean.TRUE.equals(call.getBoolean("autoMealsEnabled", false));

        SharedPreferences.Editor ed = prefs.edit();
        ed.putString("token", token != null ? token : "");
        ed.putString("uuid", uuid != null ? uuid : "");
        ed.putString("diaId", call.getString("diaId", ""));
        ed.putString("ofId", call.getString("ofId", ""));
        ed.putString("nivId", call.getString("nivId", ""));
        ed.putString("wilaya", call.getString("wilaya", ""));
        ed.putString("residence", call.getString("residence", ""));
        ed.putString("onouToken", call.getString("onouToken", ""));
        ed.putString("onouBase", call.getString("onouBase", "https://gs-api.onou.dz/api"));
        ed.putBoolean("localNotifEnabled", localNotifEnabled);
        ed.putBoolean("autoMealsEnabled", autoMealsEnabled);
        ed.putString("autoMealsJson", call.getString("autoMealsJson", "{}"));
        ed.putString("gradeFingerprintsJson", call.getString("gradeFingerprintsJson", "{}"));
        ed.putString("appealFingerprintsJson", call.getString("appealFingerprintsJson", "{}"));
        ed.putString("changeFingerprintsJson", call.getString("changeFingerprintsJson", "{}"));
        ed.apply();

        boolean scheduled = false;
        WorkManager wm = WorkManager.getInstance(ctx);
        if (token != null && !token.isEmpty() && uuid != null && !uuid.isEmpty() && (localNotifEnabled || autoMealsEnabled)) {
            Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build();
            PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(
                BackgroundSyncWorker.class,
                15,
                TimeUnit.MINUTES
            ).setConstraints(constraints).build();
            wm.enqueueUniquePeriodicWork(
                BackgroundSyncWorker.WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                req
            );
            scheduled = true;
        } else {
            wm.cancelUniqueWork(BackgroundSyncWorker.WORK_NAME);
        }

        JSObject ret = new JSObject();
        ret.put("scheduled", scheduled);
        call.resolve(ret);
    }

    @PluginMethod
    public void consumePendingState(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(BackgroundSyncWorker.PREFS_NAME, Context.MODE_PRIVATE);
        JSObject ret = new JSObject();
        ret.put("pendingNotifsJson", prefs.getString("pendingNotifsJson", "[]"));
        ret.put("autoMealsJson", prefs.getString("autoMealsJson", "{}"));
        ret.put("onouToken", prefs.getString("onouToken", ""));
        ret.put("gradeFingerprintsJson", prefs.getString("gradeFingerprintsJson", "{}"));
        ret.put("appealFingerprintsJson", prefs.getString("appealFingerprintsJson", "{}"));
        ret.put("changeFingerprintsJson", prefs.getString("changeFingerprintsJson", "{}"));
        prefs.edit().putString("pendingNotifsJson", "[]").apply();
        call.resolve(ret);
    }

    @PluginMethod
    public void clear(PluginCall call) {
        Context ctx = getContext();
        ctx.getSharedPreferences(BackgroundSyncWorker.PREFS_NAME, Context.MODE_PRIVATE).edit().clear().apply();
        WorkManager.getInstance(ctx).cancelUniqueWork(BackgroundSyncWorker.WORK_NAME);
        call.resolve();
    }
}
`;

fs.writeFileSync(path.join(javaPkgDir, 'BackgroundSyncPlugin.java'), pluginJava, 'utf8');

// 4. Register BackgroundSyncPlugin in MainActivity.java
const mainActivityJava = `package dz.webetu.plus;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BackgroundSyncPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`;

fs.writeFileSync(path.join(javaPkgDir, 'MainActivity.java'), mainActivityJava, 'utf8');
console.log('Injected native Android WorkManager background sync (BackgroundSyncWorker + BackgroundSyncPlugin + MainActivity).');
