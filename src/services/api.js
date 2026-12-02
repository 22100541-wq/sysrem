import { createClient } from "@supabase/supabase-js";

const config = {
  url: import.meta.env.VITE_SUPABASE_URL || "",
  anon: import.meta.env.VITE_SUPABASE_ANON_KEY || "",
};
export const live = Boolean(config.url && config.anon);
export const client = live ? createClient(config.url, config.anon) : null;
export async function api(action, args = {}) {
  if (!live)
    throw Error(
      "실제 이메일 인증은 서버 연결 후 사용할 수 있습니다. 로컬 시연은 인증을 대신하지 않습니다.",
    );
  const {
    data: { session },
  } = await client.auth.getSession();
  const response = await fetch(config.url + "/functions/v1/attendance-api", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: config.anon,
      Authorization: "Bearer " + (session?.access_token || config.anon),
    },
    body: JSON.stringify({ action, args }),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw Error("서버 응답을 읽을 수 없습니다.");
  }
  if (!response.ok || data.error)
    throw Error(data.error || "요청 처리에 실패했습니다.");
  return data;
}
