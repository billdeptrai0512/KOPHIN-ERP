// Bản production của Next che nội dung Error ném từ server action ("An error
// occurred in the Server Components render…"), nên lỗi nghiệp vụ phải trả về
// bằng giá trị. guard() đổi throw thành { error } cho các action của form.
export type ActionResult = { error?: string };

export async function guard(fn: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await fn();
    return {};
  } catch (e) {
    // redirect()/notFound() cũng là throw — để Next xử lý.
    if (e instanceof Error && "digest" in e && String((e as { digest?: unknown }).digest).startsWith("NEXT_")) throw e;
    return { error: e instanceof Error ? e.message : "Có lỗi xảy ra" };
  }
}
