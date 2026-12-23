// iOS project setup, run in CI (macOS) after:
//   npx cap add ios   (only if ios/ does not exist yet)
//   npx cap sync ios
// Then: node scripts/setup-ios-icons.mjs
//
// Mirrors scripts/setup-android-icons.mjs: the ios/ project is generated in
// CI and never committed. Idempotent — safe to re-run.
// Node built-ins only, no new dependencies.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const appDir = path.join(root, 'ios', 'App', 'App');
if (!fs.existsSync(appDir)) {
  console.error('ios/App/App not found. Run `npx cap add ios` and `npx cap sync ios` first (macOS required).');
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = String(pkg.version || '1.0.0');
// CURRENT_PROJECT_VERSION must be a plain integer-ish build number.
const buildNumber = version.split('.').map(n => String(parseInt(n, 10) || 0).padStart(2, '0')).join('').replace(/^0+/, '') || '1';

// ---- App icon: 1024x1024, no alpha (App Store requirement) ----
// Source is the checked-in icon derived from assets/icon.png (the same logo
// Android uses), flattened onto the Android launcher background #B7D4FC.
const iconSrc = path.join(root, 'assets', 'ios-icon-1024.png');
// The PNG is also checked in base64-encoded (assets/ios-icon-1024.png.b64)
// because some push paths only accept UTF-8 text. If the PNG itself is
// missing, decode it from the .b64 file first.
if (!fs.existsSync(iconSrc)) {
  const iconB64 = iconSrc + '.b64';
  if (fs.existsSync(iconB64)) {
    const b64 = fs.readFileSync(iconB64, 'utf8').replace(/\s+/g, '');
    fs.writeFileSync(iconSrc, Buffer.from(b64, 'base64'));
    console.log('Decoded assets/ios-icon-1024.png from assets/ios-icon-1024.png.b64.');
  }
}
if (!fs.existsSync(iconSrc)) {
  console.error('assets/ios-icon-1024.png is missing. Regenerate it from assets/icon.png:');
  console.error('  upscale to 1024x1024, flatten alpha onto #B7D4FC, save as PNG with no alpha channel.');
  process.exit(1);
}
const iconSetDir = path.join(appDir, 'Assets.xcassets', 'AppIcon.appiconset');
fs.mkdirSync(iconSetDir, { recursive: true });
fs.copyFileSync(iconSrc, path.join(iconSetDir, 'AppIcon-1024.png'));
fs.writeFileSync(
  path.join(iconSetDir, 'Contents.json'),
  JSON.stringify({
    images: [
      { filename: 'AppIcon-1024.png', idiom: 'iphone', scale: '1x', size: '1024x1024' },
      { filename: 'AppIcon-1024.png', idiom: 'ios-marketing', scale: '1x', size: '1024x1024' }
    ],
    info: { author: 'xcode', version: 1 }
  }, null, 2) + '\n',
  'utf8'
);

// ---- Info.plist: display name + portrait only ----
// No usage-description strings are added: the app uses no camera, microphone,
// location or photo-library APIs (student photo comes from the PROGRES API;
// timetable export uses Filesystem cache + Share sheet, which need none).
const plistPath = path.join(appDir, 'Info.plist');
if (fs.existsSync(plistPath)) {
  let plist = fs.readFileSync(plistPath, 'utf8');

  const setString = (key, value) => {
    const re = new RegExp(`(<key>${key}</key>\\s*<string>)[^<]*(</string>)`);
    if (re.test(plist)) plist = plist.replace(re, `$1${value}$2`);
    else plist = plist.replace('</dict>', `\t<key>${key}</key>\n\t<string>${value}</string>\n</dict>`);
  };
  setString('CFBundleDisplayName', 'Progress');

  const orientations = '\t<key>UISupportedInterfaceOrientations</key>\n\t<array>\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t</array>';
  const orientRe = /\t<key>UISupportedInterfaceOrientations<\/key>\s*<array>[\s\S]*?<\/array>/;
  if (orientRe.test(plist)) plist = plist.replace(orientRe, orientations);
  else plist = plist.replace('</dict>', `${orientations}\n</dict>`);
  // Drop the iPad-specific orientation list too, if Capacitor generated one.
  plist = plist.replace(/\t<key>UISupportedInterfaceOrientations~ipad<\/key>\s*<array>[\s\S]*?<\/array>\n?/, '');

  fs.writeFileSync(plistPath, plist, 'utf8');
} else {
  console.warn('Info.plist not found at ' + plistPath + ' — skipping plist edits.');
}

// ---- Version sync from package.json ----
const pbxPath = path.join(root, 'ios', 'App', 'App.xcodeproj', 'project.pbxproj');
if (fs.existsSync(pbxPath)) {
  let pbx = fs.readFileSync(pbxPath, 'utf8');
  pbx = pbx.replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${version};`);
  pbx = pbx.replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${buildNumber};`);
  fs.writeFileSync(pbxPath, pbx, 'utf8');
} else {
  console.warn('project.pbxproj not found — skipping version sync.');
}

console.log(`iOS setup done: Progress ${version} (build ${buildNumber}), icon + Info.plist + versions synced.`);
