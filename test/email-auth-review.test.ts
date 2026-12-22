import assert from "node:assert/strict";
import test from "node:test";
import {
  AppReviewAuthConfigurationError,
  getAppReviewAuthConfig,
} from "../src/server/auth/appReview";

const primaryEmail = "app-review@tuti.today";
const secondaryEmail = "second-review@tuti.today";

test("심사용 이메일과 자격증명을 모두 비우면 심사용 인증을 끈다", () => {
  assert.equal(getAppReviewAuthConfig(primaryEmail, {}), null);
  assert.equal(
    getAppReviewAuthConfig(primaryEmail, {
      AUTH_APP_REVIEW_EMAIL: "  ",
      AUTH_APP_REVIEW_PASSWORD: "  ",
      AUTH_APP_REVIEW_CODE: "  ",
    }),
    null,
  );
});

test("심사용 이메일을 정규화하고 구형 키와 무관하게 비밀번호만 사용한다", () => {
  const environment = {
    AUTH_APP_REVIEW_EMAIL: " App-Review@TUTI.Today ",
    AUTH_APP_REVIEW_PASSWORD: " test-review-password! ",
    AUTH_APP_REVIEW_CODE: " 483921 ",
  };
  const config = getAppReviewAuthConfig(primaryEmail, environment);

  assert.deepEqual(config, {
    email: "app-review@tuti.today",
    credential: "test-review-password!",
    verificationMethod: "password",
  });
  assert.equal(getAppReviewAuthConfig("user@example.com", environment), null);
});

test("구형 심사 키는 무시하고 이메일에 비밀번호가 없으면 차단한다", () => {
  assert.equal(getAppReviewAuthConfig(primaryEmail, { AUTH_APP_REVIEW_CODE: "483921" }), null);
  assert.throws(
    () => getAppReviewAuthConfig(primaryEmail, {
      AUTH_APP_REVIEW_EMAIL: "app-review@tuti.today",
      AUTH_APP_REVIEW_CODE: "483921",
    }),
    AppReviewAuthConfigurationError,
  );
});

test("심사용 자격증명이 일부만 있거나 형식이 잘못되면 차단한다", () => {
  const invalidEnvironments = [
    { AUTH_APP_REVIEW_EMAIL: "app-review@tuti.today" },
    { AUTH_APP_REVIEW_PASSWORD: "test-review-password!" },
    {
      AUTH_APP_REVIEW_EMAIL: "invalid-email",
      AUTH_APP_REVIEW_PASSWORD: "test-review-password!",
    },
    {
      AUTH_APP_REVIEW_EMAIL: "app-review@tuti.today",
      AUTH_APP_REVIEW_PASSWORD: "short",
    },
    {
      AUTH_APP_REVIEW_EMAIL: "app-review@tuti.today",
      AUTH_APP_REVIEW_PASSWORD: "x".repeat(129),
    },
    {
      AUTH_APP_REVIEW_EMAIL: "app-review@tuti.today",
      AUTH_APP_REVIEW_CODE: "password",
    },
    { AUTH_APP_REVIEW_SECONDARY_EMAIL: secondaryEmail },
    { AUTH_APP_REVIEW_SECONDARY_PASSWORD: "test-second-password!" },
  ];

  for (const environment of invalidEnvironments) {
    assert.throws(
      () => getAppReviewAuthConfig(primaryEmail, environment),
      AppReviewAuthConfigurationError,
    );
  }
});

test("심사용 계정 두 개를 이메일별로 분리하고 중복 이메일은 차단한다", () => {
  const environment = {
    AUTH_APP_REVIEW_EMAIL: primaryEmail,
    AUTH_APP_REVIEW_PASSWORD: "test-review-password!",
    AUTH_APP_REVIEW_SECONDARY_EMAIL: ` ${secondaryEmail.toUpperCase()} `,
    AUTH_APP_REVIEW_SECONDARY_PASSWORD: "test-second-password!",
  };
  assert.equal(getAppReviewAuthConfig(primaryEmail, environment)?.credential, environment.AUTH_APP_REVIEW_PASSWORD);
  assert.equal(getAppReviewAuthConfig(secondaryEmail, environment)?.credential, environment.AUTH_APP_REVIEW_SECONDARY_PASSWORD);
  assert.equal(getAppReviewAuthConfig("user@example.com", environment), null);
  assert.throws(
    () => getAppReviewAuthConfig(primaryEmail, { ...environment, AUTH_APP_REVIEW_SECONDARY_EMAIL: primaryEmail.toUpperCase() }),
    AppReviewAuthConfigurationError,
  );
});

test("심사 계정의 6자리 입력은 챌린지 조회 전에 막고 일반 이메일 OTP는 유지한다", async t => {
  const globalForPrisma = globalThis as unknown as { prisma?: unknown };
  const previousPrisma = globalForPrisma.prisma;
  const auditCalls: Array<{ data: { metadata: { deliveryMode: string } } }> = [];
  const challenges = t.mock.fn(async () => null);
  globalForPrisma.prisma = {
    systemLog: { create: async (input: typeof auditCalls[number]) => { auditCalls.push(input); return {}; } },
    emailVerificationCode: { findFirst: challenges },
  };
  t.after(() => { globalForPrisma.prisma = previousPrisma; });
  const { verifyEmailCode } = await import("../src/server/auth/emailCode");
  const keys = ["ACCOUNT_AUTH_ENABLED", "AUTH_APP_REVIEW_EMAIL", "AUTH_APP_REVIEW_PASSWORD", "AUTH_APP_REVIEW_SECONDARY_EMAIL", "AUTH_APP_REVIEW_SECONDARY_PASSWORD"] as const;
  const previous = keys.map(key => process.env[key]);
  t.after(() => keys.forEach((key, index) => {
    if (previous[index] === undefined) delete process.env[key];
    else process.env[key] = previous[index];
  }));
  process.env.ACCOUNT_AUTH_ENABLED = "true";
  process.env.AUTH_APP_REVIEW_EMAIL = "app-review@tuti.today";
  process.env.AUTH_APP_REVIEW_PASSWORD = "test-review-password!";
  process.env.AUTH_APP_REVIEW_SECONDARY_EMAIL = secondaryEmail;
  process.env.AUTH_APP_REVIEW_SECONDARY_PASSWORD = "test-second-password!";

  const user = { id: "test-user", role: "user" as const };

  await assert.rejects(
    verifyEmailCode(user, { email: "app-review@tuti.today", code: "483921" }),
    { code: "invalid_app_review_password_format" },
  );
  assert.equal(challenges.mock.callCount(), 0);
  assert.equal(auditCalls[0].data.metadata.deliveryMode, "app_review_password");

  // 유효 길이 비밀번호는 정상 챌린지 경로에 진입한다. DB 대신 만료 상태로 응답한다.
  await assert.rejects(
    verifyEmailCode(user, { email: "app-review@tuti.today", code: "test-review-password!" }),
    { code: "email_code_expired" },
  );
  assert.equal(challenges.mock.callCount(), 1);

  await assert.rejects(
    verifyEmailCode(user, { email: "user@example.com", code: "483921" }),
    { code: "email_code_expired" },
  );
  assert.equal(challenges.mock.callCount(), 2);
  assert.equal(auditCalls[2].data.metadata.deliveryMode, "smtp");

  await assert.rejects(
    verifyEmailCode(user, { email: secondaryEmail, code: "483921" }),
    { code: "invalid_app_review_password_format" },
  );
  assert.equal(challenges.mock.callCount(), 2);
  assert.equal(auditCalls[3].data.metadata.deliveryMode, "app_review_password");
});
