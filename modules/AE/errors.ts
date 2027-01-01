export const messages: Record<string, string> = Object.freeze({
  INVALID_ARGUMENT: "프로젝트 주소와 공개 키, 문서 제목, 조회 범위를 확인하세요.",
  RATE_LIMIT: "호출 한도에 도달했습니다. 잠시 후 다시 시도하세요.",
  HTTP_ERROR: "서버가 요청을 처리하지 못했습니다. 401 또는 403 오류라면 공개 키와 읽기 권한을 확인하세요.",
  NETWORK_ERROR: "서버와 연결하지 못했습니다. 네트워크와 요청 시간 제한을 확인하세요.",
  INVALID_RESPONSE: "응답 형식이 예상과 다릅니다. API 주소와 SDK 버전을 확인하세요.",
  UNSUPPORTED_VERSION: "이 예제는 SDK 1.x를 지원합니다. 설치한 SDK 버전을 확인하세요.",
});

const fallback = "요청을 처리하지 못했습니다. 잠시 후 다시 시도하세요.";

export function explain(error: unknown): string {
  try {
    const code = error && typeof error === "object" && "code" in error
      ? error.code
      : error instanceof Error ? error.message : error;
    return typeof code === "string" && Object.hasOwn(messages, code)
      ? messages[code]
      : fallback;
  } catch {
    return fallback;
  }
}
