import fs from 'node:fs';
import path from 'node:path';

const resDir = path.resolve('android/app/src/main/res');
const srcIconsDir = path.resolve('assets/android-icons');
if (!fs.existsSync(resDir)) process.exit(1);

for (const d of ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi']) {
  const srcD = path.join(srcIconsDir, d);
  const dstD = path.join(resDir, d);
  if (!fs.existsSync(srcD)) continue;
  fs.mkdirSync(dstD, { recursive: true });
  for (const file of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
    const s = path.join(srcD, file);
    if (fs.existsSync(s)) fs.copyFileSync(s, path.join(dstD, file));
  }
}

const valuesDir = path.join(resDir, 'values');
fs.mkdirSync(valuesDir, { recursive: true });
fs.writeFileSync(
  path.join(valuesDir, 'ic_launcher_background.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#B7D4FC</color>\n</resources>\n',
  'utf8'
);

// Create valid monochrome white vector drawable in res/drawable for Android status bar notifications
const drawableDir = path.join(resDir, 'drawable');
fs.mkdirSync(drawableDir, { recursive: true });
fs.writeFileSync(
  path.join(drawableDir, 'ic_stat_webetu.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M12,3L1,9l11,6 9,-4.91V17h2V9L12,3zM5,13.18v4L12,21l7,-3.82v-4L12,17l-7,-3.82z"/>
</vector>
`,
  'utf8'
);

// Harden AndroidManifest.xml & inject required Android 13/14 notification permissions
const manifestPath = path.resolve('android/app/src/main/AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');

  const requiredPerms = [
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.VIBRATE',
    'android.permission.RECEIVE_BOOT_COMPLETED',
    'android.permission.WAKE_LOCK',
    'android.permission.SCHEDULE_EXACT_ALARM'
  ];

  const missingTags = requiredPerms
    .filter(p => !manifest.includes(p))
    .map(p => `    <uses-permission android:name="${p}" />`);

  if (missingTags.length) {
    manifest = manifest.replace('<application', `${missingTags.join('\n')}\n\n    <application`);
  }

  if (/android:allowBackup="[^"]*"/.test(manifest)) {
    manifest = manifest.replace(/android:allowBackup="[^"]*"/, 'android:allowBackup="false"');
  } else {
    manifest = manifest.replace('<application', '<application android:allowBackup="false"');
  }
  if (/android:usesCleartextTraffic="[^"]*"/.test(manifest)) {
    manifest = manifest.replace(/android:usesCleartextTraffic="[^"]*"/, 'android:usesCleartextTraffic="false"');
  } else {
    manifest = manifest.replace('<application', '<application android:usesCleartextTraffic="false"');
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
}
