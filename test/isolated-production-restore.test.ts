import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, mkdtemp, mkdir, writeFile, rm, readdir } from "node:fs/promises";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { verifyIsolatedRestore, type RestoreReferences } from "../src/server/legal/isolatedRestoreVerification";

function fixture() {
  const objects = [{ key: "journal-images/private/photo.webp", bytes: Buffer.from("synthetic-photo") }, { key: "harumadi-pdfs/private/harumadiPdf.pdf", bytes: Buffer.from("synthetic-pdf") }];
  const manifest = { objects: objects.map(item => ({ key: item.key, file: `${Buffer.from(item.key).toString("base64url")}.object`, size: item.bytes.length, sha256: createHash("sha256").update(item.bytes).digest("hex") })) };
  const refs: RestoreReferences = { accounts: 1, journals: 1, harumadiPdfs: 1, migrations: 75, failedMigrations: 0, unvalidatedForeignKeys: 0, postgresMajor: 17,
    images: [objects[0].key], pdfs: [{ key: objects[1].key, pageCount: 2 }], externalImages: 0, embeddedImages: 0 };
  const restored = new Map<string, Buffer>();
  const io = {
    read: async (file: string) => objects[manifest.objects.findIndex(item => item.file === file)].bytes,
    put: async (item: { key: string }, bytes: Buffer) => { restored.set(item.key, bytes); },
    get: async (key: string) => restored.get(key)!,
    image: async (bytes: Buffer) => { assert.equal(bytes.toString(), "synthetic-photo"); },
    pdf: async () => 2,
  };
  return { manifest, refs, io, restored };
}

test("격리 저장소 쓰기·재조회·바이트 해시·기록 참조·이미지 해독·PDF 쪽 수를 검사한다", async () => {
  const f = fixture();
  const result = await verifyIsolatedRestore(f.manifest, f.refs, f.io);
  assert.equal(result.objectsRestoredAndReadBack, 2);
  assert.equal(result.imagesDecoded, 1);
  assert.equal(result.pdfsDecoded, 1);
  assert.equal(result.productionDatabaseTouched, false);
  assert.equal(result.productionObjectStorageTouched, false);
  assert.equal(result.privacyReplayPerformed, false);
  assert.doesNotMatch(JSON.stringify(result), /private|synthetic|photo\.webp|harumadiPdf\.pdf/);
});

test("손상·누락·잘못된 DB·쪽 수·메모리 한도 초과를 성공 처리하지 않는다", async () => {
  const wrongDb = fixture(); wrongDb.refs.postgresMajor = 16;
  await assert.rejects(verifyIsolatedRestore(wrongDb.manifest, wrongDb.refs, wrongDb.io), /DATABASE_VALIDATION/);
  const missing = fixture(); missing.refs.images.push("missing");
  await assert.rejects(verifyIsolatedRestore(missing.manifest, missing.refs, missing.io), /IMAGE_REFERENCE_MISSING/);
  const wrongReadback = fixture(); wrongReadback.io.get = async () => Buffer.from("damaged");
  await assert.rejects(verifyIsolatedRestore(wrongReadback.manifest, wrongReadback.refs, wrongReadback.io), /RESTORED_OBJECT_MISMATCH/);
  const wrongPages = fixture(); wrongPages.io.pdf = async () => 3;
  await assert.rejects(verifyIsolatedRestore(wrongPages.manifest, wrongPages.refs, wrongPages.io), /PDF_PAGE_COUNT_MISMATCH/);
  const oversize = fixture(); oversize.manifest.objects[0].size = 33 * 1024 * 1024;
  await assert.rejects(verifyIsolatedRestore(oversize.manifest, oversize.refs, oversize.io), /OBJECT_METADATA_INVALID/);
  const decoderFailure = fixture(); decoderFailure.io.image = async () => { throw new Error("DECODE_FAILED"); };
  await assert.rejects(verifyIsolatedRestore(decoderFailure.manifest, decoderFailure.refs, decoderFailure.io), /DECODE_FAILED/);
});

test("실제 백업 시험은 운영 Compose·자격증명·포트 공개 없이 전용 자원만 쓴다", async () => {
  const path = "scripts/ops/tuti-prod-backup-restore-test";
  const source = await readFile(path, "utf8");
  assert.equal(spawnSync("sh", ["-n", path]).status, 0);
  assert.doesNotMatch(source, /docker compose|--env-file|--publish|--privileged|--network host|timeout 240 limits/);
  for (const value of ["--network none", '--network "container:$garage_name"', '"$db_scratch/data:/var/lib/postgresql/data"', "--tmpfs /var/lib/garage:", '--label "tuti.restore-test=$test_id"', '"$backup_dir:/backup:ro"', "--log-driver none", "--cap-drop ALL", "--memory", '"$owner" != "$test_id"', "--no-owner --no-privileges --exit-on-error"]) assert.ok(source.includes(value), value);
  assert.ok(source.indexOf('sh scripts/ops/tuti-prod-backup-verify "$backup_id"') < source.indexOf('limits 1536m --detach'));
  assert.match(source, /for restore_section in pre-data data post-data/);
  assert.match(source, /--section "\$restore_section" --jobs "\$jobs" \/backup\/postgres.dump/);
  assert.match(source, /restore_started_at \+ 1800/);
  assert.match(source, /max_wal_size=1GB/);
  assert.match(source, /isolated-restore-progress\.sql/);
  const coreStageStart = source.indexOf('  core_started_at=');
  assert.ok(coreStageStart > 0);
  assert.doesNotMatch(source.slice(0, coreStageStart), /--exclude-table|--table |--schema /);
  assert.match(source.slice(coreStageStart), /--exclude-table-data=public\.\$table/);
  assert.match(source, /--shm-size 256m/);
  assert.match(source, /-lt 4194304/);
  assert.match(source, /-lt 67108864/);
  assert.match(source, /-gt 33554432/);
  assert.match(source, /disk-limit/);
  assert.match(source, /kill "\$disk_monitor_pid"/);
  assert.match(source, /isolated-restore\.lock/);
  assert.match(source, /MemAvailable/);
  assert.match(source, /CPUCfsQuota/);
  assert.match(source, /sandboxResourcesRemoved/);
  assert.match(source, /cat \/proc\/1\/comm/);
  assert.match(source, /createdb --host \/var\/run\/postgresql --port 5432 --username postgres --template template0 restore_test/);
});

test("래퍼 전체 대역 실행은 성공·복원 실패 모두 자기 시험 컨테이너만 정리한다", async t => {
  // NAS의 /tmp는 noexec이므로 대역 실행 파일만 작업 트리의 일회성 폴더에 둔다.
  const root = await mkdtemp(join(process.cwd(), ".restore-wrapper-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const directory of ["bin", ".ops-state", "scripts/ops", "backups/20261020-233213", "containers"]) await mkdir(join(root, directory), { recursive: true });
  await writeFile(join(root, "backups/20261020-233213/postgres.dump"), "synthetic-dump");
  await writeFile(join(root, "scripts/ops/tuti-prod-backup-verify"), "#!/bin/sh\nexit 0\n");
  await writeFile(join(root, "scripts/ops/isolated-restore-observations.sql"), "SELECT 1;\n");
  await writeFile(join(root, "scripts/ops/isolated-restore-progress.sql"), "SELECT 1;\n");
  await writeFile(join(root, "scripts/ops/core-backup-excluded-data-tables.txt"), await readFile("scripts/ops/core-backup-excluded-data-tables.txt"));
  await writeFile(join(root, "scripts/ops/core-backup-snapshot.sql"), "SELECT 1;\n");
  await writeFile(join(root, "bin/git"), "#!/bin/sh\nexit 0\n", { mode: 0o700 });
  await writeFile(join(root, "bin/docker"), `#!${process.execPath}
import fs from 'node:fs';
import path from 'node:path';
const a = process.argv.slice(2), root = process.env.MOCK_RESTORE_ROOT;
fs.appendFileSync(path.join(root, 'calls'), JSON.stringify(a) + '\\n');
const state = name => path.join(root, 'containers', name);
if (a[0] === 'image') process.exit(0);
if (a[0] === 'info') { console.log(a.join(' ').includes('MemoryLimit') ? 'true' : 'false'); process.exit(0); }
if (a[0] === 'run') {
  if (a.includes('id')) { console.log(a.includes('-u') ? process.getuid() : process.getgid()); process.exit(0); }
  if (a.includes('bash')) { console.log('{"scope":"backup-archive-profile-only","archiveBytes":123,"restorePerformed":false}'); process.exit(0); }
  const name = a[a.indexOf('--name') + 1], label = a[a.indexOf('--label') + 1].split('=')[1];
  fs.writeFileSync(state(name), label);
  const logMount = a.find(value => value.endsWith(':/sandbox-logs'));
  if (logMount) fs.writeFileSync(path.join(root, 'pglogpath'), logMount.slice(0, -':/sandbox-logs'.length));
  const workMount = a.find(value => value.endsWith(':/sandbox-work'));
  if (workMount) fs.writeFileSync(path.join(root, 'workpath'), workMount.slice(0, -':/sandbox-work'.length));
  if (name.endsWith('-node')) { fs.unlinkSync(state(name)); console.log('{"testObjectsVerified":true}'); }
  process.exit(0);
}
if (a[0] === 'exec') {
  if (a.includes('sh') && a.some(value => value.includes('exec pg_dump'))) {
    if (process.env.FAIL_MODE === 'core-dump') process.exit(1);
    fs.writeFileSync(path.join(fs.readFileSync(path.join(root,'workpath'),'utf8'),'core.dump'), 'PGDMP synthetic core');
  }
  if (a.includes('test') && a.includes('-r')) process.exit(a.includes('--user') && a.includes('0:0') ? 0 : 1);
  if (a.includes('pg_restore') && (!a.includes('--user') || !a.includes('0:0'))) { console.error('could not open input file: Permission denied'); process.exit(1); }
  if (a.includes('pg_restore') && a.includes('--list')) {
    console.log('2; 3079 16540 EXTENSION - postgis');
    if (['tiger-only', 'tiger-data', 'keep-tiger-data'].includes(process.env.FAIL_MODE)) {
      console.log('3; 3079 16541 EXTENSION - postgis_tiger_geocoder');
      console.log('4; 0 0 COMMENT - EXTENSION postgis_tiger_geocoder');
    }
    if (['tiger-data', 'keep-tiger-data'].includes(process.env.FAIL_MODE)) console.log('5; 0 16542 TABLE DATA tiger private_table postgres');
    if (process.env.FAIL_MODE === 'missing-extension') {
      console.log('3; 3079 16541 EXTENSION - postgis_tiger_geocoder');
      console.log('4; 3079 16542 EXTENSION - private_extension');
    }
    process.exit(0);
  }
  if (a.includes('psql') && a.some(value => value.includes('FROM pg_available_extensions'))) {
    console.log('postgis');
    if (process.env.FAIL_MODE === 'keep-tiger-data') console.log('postgis_tiger_geocoder');
    process.exit(0);
  }
  if (a.includes('psql') && a.includes('-Atq') && fs.readFileSync(0, 'utf8').includes('isolated-postgres-upgrade-check')) {
    if (process.env.FAIL_MODE === 'upgrade-check') process.exit(1);
    console.log('{"stage":"isolated-postgres-upgrade-check","spatialQueryVerified":true}');
    process.exit(0);
  }
  if (a.includes('pg_restore') && process.env.FAIL_RESTORE === 'true' && a[a.indexOf('--section') + 1] === process.env.FAIL_SECTION) {
    if (process.env.FAIL_MODE === 'space') {
      const logDir = fs.readFileSync(path.join(root, 'pglogpath'), 'utf8');
      fs.writeFileSync(path.join(logDir, 'postgres.log'), 'PANIC: private-path No space left on device');
      console.error('pg_restore: server closed the connection unexpectedly: private-row');
    } else if (process.env.FAIL_MODE === 'extension') {
      console.error('pg_restore: error: could not execute query: ERROR: could not load library "private-path": cannot open shared object file: No such file or directory');
    } else if (process.env.FAIL_MODE === 'socket') {
      console.error('pg_restore: error: connection to server on socket "private-path" failed: No such file or directory');
    } else console.error('ERROR: private-row already exists');
    process.exit(1);
  }
  if (a.includes('psql')) console.log('{}');
  process.exit(0);
}
if (a[0] === 'container' && a[1] === 'inspect') {
  const name = a[a.length - 1];
  if (!fs.existsSync(state(name))) process.exit(1);
  if (a.includes('--format')) {
    if (a.join(' ').includes('.State.Running')) console.log(JSON.stringify({stage:'isolated-postgres-status',running:false,oomKilled:process.env.FAIL_MODE === 'oom',exitCode:1}));
    else console.log(fs.readFileSync(state(name), 'utf8'));
  }
  process.exit(0);
}
if (a[0] === 'rm') {
  const name = a[a.length - 1];
  if (!name.startsWith('tuti-restore-test-')) process.exit(1);
  fs.unlinkSync(state(name)); process.exit(0);
}
process.exit(1);
`, { mode: 0o700 });
  const source = (await readFile("scripts/ops/tuti-prod-backup-restore-test", "utf8"))
    .replace('"$(id -u)" != 0', '"0" != 0')
    .replace('project_dir="/var/services/homes/Tutiadmin/source/Tuti"', `project_dir=${JSON.stringify(root)}`)
    .replace('backup_root="/volume1/tuti/backups/full"', `backup_root=${JSON.stringify(join(root, "backups"))}`)
    .replace('disk_root="/volume1/tuti/restore-tests"', `disk_root=${JSON.stringify(join(root, "restore-tests"))}`)
    .replace('"0:700"', JSON.stringify(`${process.getuid?.() ?? 0}:700`))
    .replace('PATH="/usr/local/bin:', `PATH="${join(root, "bin")}:/usr/local/bin:`)
    .replaceAll('git -c safe.directory=', `${join(root, "bin/git")} -c safe.directory=`)
    .replace(/available_kb="\$\(awk[^\n]+/, 'available_kb="8388608"')
    .replace(/available_disk_kb="\$\(df[^\n]+/, 'available_disk_kb="83886080"');
  const wrapper = join(root, "wrapper.sh");
  await writeFile(wrapper, source);
  const run = (fail: boolean, mode = "exists", profile: boolean | "core" | "upgrade" | "without-tiger" | "with-tiger" = false, section = "pre-data") => spawnSync("sh", [wrapper, "20261020-233213", ...(profile === "with-tiger" ? ["--postgres-upgrade-with-tiger"] : profile === "without-tiger" ? ["--postgres-upgrade-without-tiger"] : profile === "upgrade" ? ["--postgres-upgrade-check"] : profile === "core" ? ["--core-test"] : profile ? ["--profile"] : [])], { env: { ...process.env, MOCK_RESTORE_ROOT: root, FAIL_RESTORE: String(fail), FAIL_MODE: mode, FAIL_SECTION: section }, encoding: "utf8", timeout: 15000 });
  const success = run(false);
  assert.equal(success.status, 0, success.stdout + success.stderr);
  assert.match(success.stdout, /sandboxResourcesRemoved.*true/);
  assert.match(success.stdout, /"serverUserCanReadArchive":false/);
  assert.match(success.stdout, /"restoreClientUser":"root"/);
  for (const section of ["pre-data", "data", "post-data"]) assert.ok(success.stdout.includes(`"section":"${section}","status":"completed"`));
  const failure = run(true);
  assert.equal(failure.status, 1, failure.stdout + failure.stderr);
  assert.match(failure.stderr, /isolated-postgres-restore/);
  assert.match(failure.stderr, /DATABASE_OBJECT_ALREADY_EXISTS/);
  assert.doesNotMatch(failure.stderr + failure.stdout, /private-row/);
  assert.match(failure.stdout, /sandboxResourcesRemoved.*true/);
  const space = run(true, "space");
  assert.equal(space.status, 1, space.stdout + space.stderr);
  assert.match(space.stderr, /SANDBOX_SPACE_EXHAUSTED/);
  assert.doesNotMatch(space.stderr + space.stdout, /private-path|private-row/);
  assert.match(space.stdout, /sandboxResourcesRemoved.*true/);
  for (const [kind, reason] of [["extension", "EXTENSION_UNAVAILABLE"], ["socket", "SANDBOX_SOCKET_UNAVAILABLE"]]) {
    const diagnostic = run(true, kind, "upgrade");
    assert.equal(diagnostic.status, 1, diagnostic.stdout + diagnostic.stderr);
    assert.ok(diagnostic.stderr.includes(reason));
    assert.doesNotMatch(diagnostic.stderr + diagnostic.stdout, /private-path/);
    assert.match(diagnostic.stdout, /sandboxResourcesRemoved.*true/);
  }
  const oom = run(true, "oom");
  assert.equal(oom.status, 1, oom.stdout + oom.stderr);
  assert.match(oom.stderr, /SANDBOX_MEMORY_EXHAUSTED/);
  assert.match(oom.stderr, /"oomKilled":true/);
  for (const section of ["data", "post-data"]) {
    const partial = run(true, "exists", false, section);
    assert.equal(partial.status, 1, partial.stdout + partial.stderr);
    assert.match(partial.stdout, /"section":"pre-data","status":"completed"/);
    assert.ok(partial.stderr.includes(`"section":"${section}"`));
    assert.doesNotMatch(partial.stdout, /testObjectsVerified/);
    assert.match(partial.stdout, /sandboxResourcesRemoved.*true/);
  }
  assert.deepEqual(await readdir(join(root, "restore-tests")), []);
  const beforeProfile = (await readFile(join(root, "calls"), "utf8")).trim().split("\n").length;
  const profile = run(false, "exists", true);
  assert.equal(profile.status, 0, profile.stdout + profile.stderr);
  assert.match(profile.stdout, /backup-archive-profile-only/);
  assert.match(profile.stdout, /"restorePerformed":false/);
  const calls = (await readFile(join(root, "calls"), "utf8")).trim().split("\n").map(line => JSON.parse(line) as string[]);
  assert.ok(calls.slice(beforeProfile).every(args => args[0] !== "exec" && !args.includes("--detach")));
  assert.ok(calls.some(args => args.includes("--network") && args.includes("none")));
  assert.ok(calls.filter(args => args[0] === "rm").every(args => args.at(-1)?.startsWith("tuti-restore-test-")));
  const restoredSections = calls.filter(args => args[0] === "exec" && args.includes("pg_restore") && args.includes("--section"));
  assert.ok(restoredSections.some(args => args.includes("data") && args[args.indexOf("--jobs") + 1] === "2"));
  assert.ok(restoredSections.every(args => !args.includes("-i") && args.includes("/backup/postgres.dump")));
  assert.ok(restoredSections.every(args => args[args.indexOf("--user") + 1] === "0:0" && args[args.indexOf("--username") + 1] === "postgres"));
  const core = run(false, "exists", "core");
  assert.equal(core.status, 0, core.stdout + core.stderr);
  assert.match(core.stdout, /"stage":"core-database-round-trip","status":"completed"/);
  assert.match(core.stdout, /sandboxResourcesRemoved.*true/);
  const coreFailure = run(false, "core-dump", "core");
  assert.equal(coreFailure.status, 1, coreFailure.stdout + coreFailure.stderr);
  assert.match(coreFailure.stderr, /core-dump-create/);
  assert.match(coreFailure.stdout, /sandboxResourcesRemoved.*true/);
  const upgrade = run(false, "exists", "upgrade");
  assert.equal(upgrade.status, 0, upgrade.stdout + upgrade.stderr);
  assert.match(upgrade.stdout, /isolated-postgres-upgrade-check.*spatialQueryVerified.*true/);
  assert.match(upgrade.stdout, /sandboxResourcesRemoved.*true/);
  const missingExtension = run(false, "missing-extension", "upgrade");
  assert.equal(missingExtension.status, 1, missingExtension.stdout + missingExtension.stderr);
  assert.match(missingExtension.stdout, /"missingKnownExtension":"postgis_tiger_geocoder"/);
  assert.match(missingExtension.stdout, /"missingExtensions":2,"unknownNamesSuppressed":1/);
  assert.doesNotMatch(missingExtension.stdout + missingExtension.stderr, /private_extension|"section":"pre-data"/);
  assert.match(missingExtension.stdout, /sandboxResourcesRemoved.*true/);
  const upgradeFailure = run(false, "upgrade-check", "upgrade");
  assert.equal(upgradeFailure.status, 1, upgradeFailure.stdout + upgradeFailure.stderr);
  assert.match(upgradeFailure.stderr, /isolated-postgres-upgrade-check/);
  assert.doesNotMatch(upgradeFailure.stdout, /testObjectsVerified/);
  assert.match(upgradeFailure.stdout, /sandboxResourcesRemoved.*true/);
  const allCalls = await readFile(join(root, "calls"), "utf8");
  assert.match(allCalls, /postgis\/postgis:17-3\.7@sha256:[a-f0-9]{64}/);
  const withoutTiger = run(false, "tiger-only", "without-tiger");
  assert.equal(withoutTiger.status, 0, withoutTiger.stdout + withoutTiger.stderr);
  assert.match(withoutTiger.stdout, /"excludedExtensionEntries":1,"excludedCommentEntries":1,"otherTigerEntries":0/);
  assert.match(withoutTiger.stdout, /spatialQueryVerified.*true/);
  const updatedCalls = (await readFile(join(root, "calls"), "utf8")).slice(allCalls.length).trim().split("\n").map(line => JSON.parse(line) as string[]);
  assert.equal(updatedCalls.filter(args => args.includes("--section") && args.includes("--use-list") && args.includes("/restore-list/allowed.toc")).length, 3);
  const withTigerData = run(false, "tiger-data", "without-tiger");
  assert.equal(withTigerData.status, 1, withTigerData.stdout + withTigerData.stderr);
  assert.match(withTigerData.stdout, /"otherTigerEntries":1/);
  assert.doesNotMatch(withTigerData.stdout + withTigerData.stderr, /private_table|"section":"pre-data"/);
  assert.match(withTigerData.stdout, /sandboxResourcesRemoved.*true/);
  const beforeTiger = (await readFile(join(root, "calls"), "utf8")).length;
  const preserveTiger = run(false, "keep-tiger-data", "with-tiger");
  assert.equal(preserveTiger.status, 0, preserveTiger.stdout + preserveTiger.stderr);
  assert.match(preserveTiger.stdout, /spatialQueryVerified.*true/);
  assert.doesNotMatch(preserveTiger.stdout, /isolated-tiger-exclusion-check|private_table/);
  const preservedCalls = (await readFile(join(root, "calls"), "utf8")).slice(beforeTiger);
  assert.match(preservedCalls, /tuti:postgres17-postgis37-tiger2025\.2/);
  assert.doesNotMatch(preservedCalls, /--use-list/);
  assert.deepEqual(await readdir(join(root, "restore-tests")), []);
});
