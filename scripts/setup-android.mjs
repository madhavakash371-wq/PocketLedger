import fs from 'fs';
import path from 'path';

const manifestPath = path.join(process.cwd(), 'android', 'app', 'src', 'main', 'AndroidManifest.xml');

if (!fs.existsSync(manifestPath)) {
  console.error('AndroidManifest.xml not found at:', manifestPath);
  process.exit(1);
}

let content = fs.readFileSync(manifestPath, 'utf8');

const requiredPermissions = [
  'android.permission.INTERNET',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS'
];

for (const perm of requiredPermissions) {
  if (!content.includes(perm)) {
    const tag = `    <uses-permission android:name="${perm}" />\n`;
    content = content.replace('<application', `${tag}<application`);
    console.log(`Added permission: ${perm}`);
  }
}

fs.writeFileSync(manifestPath, content, 'utf8');
console.log('AndroidManifest.xml updated successfully with audio & internet permissions.');
