import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const path = "scripts/ops/tuti-prod-postgres-cutover";
const cutover = readFileSync(path, "utf8");
const position = (substring: string) => {
  const index = cutover.indexOf(substring);
  assert.ok(index >= 0, substring);
  return index;
};

test("DB 전환은 예상 이미지와 볼륨을 고정하며 읽기 전용 점검 모드로 중단 가능하다", () => {
  assert.equal(spawnSync("sh", ["-n", path]).status, 0);
  assert.match(cutover, /old_volume=tuti-prod_tuti_prod_postgres/);
  assert.match(cutover, /new_volume=tuti-prod_pg17_postgis37_20261218/);
  assert.match(cutover, /\$new_image_id\|volume:\$new_volume/);
  assert.ok(position("flock --exclusive --nonblock 9") < position("if ! preflight"));
  assert.ok(position('[ "$mode" = --apply ] || exit 0') < position("docker volume create"));
  assert.doesNotMatch(cutover, /docker volume (?:rm|prune)|compose down|--clean/);
});

test("최종 백업과 격리 복원 검증 전에는 운영 볼륨을 전환하지 않는다", () => {
  const ordered = ["--network none --memory", "stage=final-backup", "sh scripts/ops/tuti-planned-container-stop tuti-prod", "sh scripts/ops/tuti-prod-backup >", "stage=logical-restore", "stage=compare", "stage=db-switch", "stage=app-start", "app_start_attempted=true", 'docker start "$app_id" >> "$state/private.log" 2>&1\nwait_ready'];
  for (let i = 1; i < ordered.length; i++) assert.ok(position(ordered[i - 1]) < position(ordered[i]), ordered[i]);
  assert.match(cutover, /if \[ "\$app_start_attempted" = true \]; then[\s\S]*?elif \[ "\$app_paused" = true \]/);
  assert.match(cutover, /cmp -s "\$env_file" "\$state\/production.env.applied"/);
});
