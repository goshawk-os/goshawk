#!/usr/bin/env node
/**
 * Standalone CLI Installer for mydesktop.club
 * Run via: npm run setup
 */

import { getDB, setInstalled, isInstalled } from '../server/db';
import { ensureUploadDirs } from '../server/storage';
import bcrypt from 'bcryptjs';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const question = (query: string): Promise<string> => new Promise((resolve) => rl.question(query, resolve));

async function runCliInstaller() {
  console.log('\n======================================================');
  console.log('   mydesktop.club Standalone CLI Installer');
  console.log('   Independent of Google Infrastructure / Cloud Run');
  console.log('======================================================\n');

  if (isInstalled()) {
    const ans = await question('Platform is already installed. Do you want to re-run setup? (y/N): ');
    if (ans.toLowerCase() !== 'y') {
      console.log('Setup aborted. Existing installation preserved.');
      rl.close();
      process.exit(0);
    }
  }

  ensureUploadDirs();
  const db = getDB();

  console.log('1. Database: SQLite engine initialized at ./data/mydesktop.db (WAL mode)');

  const adminEmail = (await question('Enter Administrator Email [rtuckwell@gmail.com]: ')) || 'rtuckwell@gmail.com';
  const adminUsername = (await question('Enter Administrator Username [Administrator]: ')) || 'Administrator';
  let adminPassword = await question('Enter Administrator Password (min 6 chars) [admin1234]: ');
  if (!adminPassword || adminPassword.length < 6) {
    adminPassword = 'admin1234';
    console.log('Using default temporary password: admin1234 (please change upon login)');
  }

  console.log('\nCreating Administrator account...');
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(adminPassword, salt);
  const adminId = 'usr-admin-' + Date.now();

  db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, avatar, bio, created_at)
    VALUES (?, ?, ?, ?, 'admin', ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET
      name = excluded.name,
      password_hash = excluded.password_hash,
      role = 'admin'
  `).run(
    adminId,
    adminUsername,
    adminEmail,
    passwordHash,
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    'System Administrator',
    new Date().toISOString()
  );

  setInstalled(true, adminEmail, 'sqlite');
  console.log('\n======================================================');
  console.log('   INSTALLATION COMPLETE!');
  console.log('   Installed lockfile written to: ./data/installed.lock');
  console.log(`   Admin Login: ${adminEmail}`);
  console.log('   Start dev server: npm run dev');
  console.log('   Start production server: npm run build && npm start');
  console.log('======================================================\n');

  rl.close();
  process.exit(0);
}

runCliInstaller().catch((err: any) => {
  console.error('Installation failed:', err);
  process.exit(1);
});
