import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

async function packGoshawkBundle() {
  const rootDir = process.cwd();
  let bundleVersion = '1.0.0';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf8'));
    if (pkg.version) bundleVersion = pkg.version;
  } catch {}

  console.log(`[PackGoshawkBundle] Building goshawk-os-bundle.zip (v${bundleVersion})...`);
  const zip = new JSZip();
  const alreadyCompressedRe = /\.(gz|tgz|png|jpe?g|webp|woff2?|mp4|webm)$/i;

  function addFileToZip(zipPath: string, filePath: string) {
    zip.file(zipPath, fs.readFileSync(filePath), {
      compression: alreadyCompressedRe.test(zipPath) ? 'STORE' : 'DEFLATE',
      compressionOptions: alreadyCompressedRe.test(zipPath) ? undefined : { level: 9 },
    });
  }

  function addFolderRecursivelyToZip(
    folderPath: string,
    zipFolderPath: string,
    options: { skipTarGz?: boolean } = {}
  ) {
    if (!fs.existsSync(folderPath)) return;
    const items = fs.readdirSync(folderPath);
    for (const item of items) {
      if (
        item.endsWith('.zip') ||
        item.endsWith('.map') ||
        (options.skipTarGz && (item.endsWith('.tar.gz') || item.endsWith('.tgz'))) ||
        item.endsWith('.db') ||
        item.endsWith('.db-wal') ||
        item.endsWith('.db-shm') ||
        item === 'node_modules' ||
        item === 'data' ||
        item === 'uploads' ||
        item === 'aistudio' ||
        item === 'installed.lock' ||
        (item.startsWith('.') && item !== '.well-known')
      ) {
        continue;
      }
      const fullPath = path.resolve(folderPath, item);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) {
        addFolderRecursivelyToZip(fullPath, `${zipFolderPath}/${item}`, options);
      } else {
        addFileToZip(`${zipFolderPath}/${item}`, fullPath);
      }
    }
  }

  for (const singleFile of ['app.js', '.htaccess', '.env.example', 'server.ts']) {
    const fullPath = path.resolve(rootDir, singleFile);
    if (fs.existsSync(fullPath)) {
      addFileToZip(singleFile, fullPath);
      console.log(`  + Added ${singleFile}`);
    }
  }

  // Write a lean production-only package.json for cPanel / iFastNet (no Vite/React/TS build deps)
  const rawPkgPath = path.resolve(rootDir, 'package.json');
  if (fs.existsSync(rawPkgPath)) {
    const rawPkg = JSON.parse(fs.readFileSync(rawPkgPath, 'utf8'));
    const runtimeDeps = [
      'bcryptjs',
      'better-sqlite3',
      'compression',
      'dotenv',
      'express',
      'jsonwebtoken',
      'jszip',
      'nodemailer',
    ];
    const prodDeps: Record<string, string> = {};
    for (const dep of runtimeDeps) {
      if (rawPkg.dependencies?.[dep]) {
        prodDeps[dep] = rawPkg.dependencies[dep];
      }
    }
    const prodPkg = {
      name: 'goshawk-os-site',
      private: true,
      version: rawPkg.version || bundleVersion,
      type: 'module',
      scripts: {
        start: 'node app.js',
        setup: 'node scripts/install.js',
      },
      dependencies: prodDeps,
    };
    zip.file('package.json', JSON.stringify(prodPkg, null, 2) + '\n', {
      compression: 'DEFLATE',
      compressionOptions: { level: 9 },
    });
    console.log('  + Added lean production package.json (8 runtime dependencies)');
  }

  for (const dirName of ['server', 'shared', 'scripts']) {
    const dirPath = path.resolve(rootDir, dirName);
    if (fs.existsSync(dirPath)) {
      addFolderRecursivelyToZip(dirPath, dirName);
      console.log(`  + Added ${dirName}/`);
    }
  }

  const publicPath = path.resolve(rootDir, 'public');
  if (fs.existsSync(publicPath)) {
    const keepInPublic = new Set(['maintenance.html', 'robots.txt', 'sitemap.xml', 'llms.txt']);
    for (const item of fs.readdirSync(publicPath)) {
      const fullPath = path.resolve(publicPath, item);
      const stat = fs.statSync(fullPath);
      if (item === '.well-known' && stat.isDirectory()) {
        addFolderRecursivelyToZip(fullPath, 'public/.well-known');
      } else if (
        stat.isFile() &&
        (item.endsWith('.tar.gz') || item.endsWith('.tgz') || keepInPublic.has(item))
      ) {
        addFileToZip(`public/${item}`, fullPath);
      }
    }
    console.log('  + Added public/ runtime archives & SEO files');
  }

  const distPath = path.resolve(rootDir, 'dist');
  const hasDist = fs.existsSync(distPath);
  if (hasDist) {
    addFolderRecursivelyToZip(distPath, 'dist', { skipTarGz: true });
    console.log('  + Added dist/');
  }

  const manifest = {
    name: 'Goshawk OS Deployment Bundle',
    domain: 'goshawk-os.com',
    version: bundleVersion,
    createdAt: new Date().toISOString(),
    hasDist,
    hasAppJs: fs.existsSync(path.resolve(rootDir, 'app.js')),
  };
  zip.file('goshawk-manifest.json', JSON.stringify(manifest, null, 2));

  const zipBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  const rootZipPath = path.resolve(rootDir, 'goshawk-os-bundle.zip');
  fs.writeFileSync(rootZipPath, zipBuffer);
  console.log(
    `[PackGoshawkBundle] Created ${rootZipPath} (${(zipBuffer.length / (1024 * 1024)).toFixed(2)} MB)`
  );
}

packGoshawkBundle()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[PackGoshawkBundle] Error:', err);
    process.exit(1);
  });
