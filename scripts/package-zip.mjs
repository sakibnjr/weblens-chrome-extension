import { execSync } from 'child_process';
import { existsSync, unlinkSync } from 'fs';
import { resolve } from 'path';

const zipPath = resolve('weblens-chrome-extension.zip');
if (existsSync(zipPath)) {
  unlinkSync(zipPath);
}

if (process.platform === 'win32') {
  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${resolve('dist')}\\*' -DestinationPath '${zipPath}' -Force"`,
    { stdio: 'inherit' }
  );
} else {
  execSync(`cd "${resolve('dist')}" && zip -r "${zipPath}" .`, { stdio: 'inherit' });
}

console.log(`Packaged extension archive: ${zipPath}`);
