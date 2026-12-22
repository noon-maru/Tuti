const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

type AuthEnvironment = Record<string, string | undefined>;

export type AppReviewAuthConfig = {
  email: string;
  credential: string;
  verificationMethod: "password";
};

export class AppReviewAuthConfigurationError extends Error {
  readonly code = "app_review_auth_not_configured";

  constructor() {
    super("심사용 계정 설정을 확인해주세요.");
  }
}

function parseAppReviewAuthConfig(
  configuredEmail: string | undefined,
  configuredPassword: string | undefined,
): AppReviewAuthConfig | null {
  const email = configuredEmail?.trim().toLowerCase() ?? "";
  const password = configuredPassword?.trim() ?? "";
  if (!email && !password) return null;

  if (!EMAIL_PATTERN.test(email)) {
    throw new AppReviewAuthConfigurationError();
  }

  if (
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    throw new AppReviewAuthConfigurationError();
  }

  return {
    email,
    credential: password,
    verificationMethod: "password",
  };
}

export function getAppReviewAuthConfig(
  email: string,
  environment: AuthEnvironment = process.env,
): AppReviewAuthConfig | null {
  const primary = parseAppReviewAuthConfig(
    environment.AUTH_APP_REVIEW_EMAIL,
    environment.AUTH_APP_REVIEW_PASSWORD,
  );
  const secondary = parseAppReviewAuthConfig(
    environment.AUTH_APP_REVIEW_SECONDARY_EMAIL,
    environment.AUTH_APP_REVIEW_SECONDARY_PASSWORD,
  );
  if (primary && secondary && primary.email === secondary.email) {
    throw new AppReviewAuthConfigurationError();
  }
  if (primary?.email === email) return primary;
  return secondary?.email === email ? secondary : null;
}
