export async function renderPdf(html: string): Promise<Buffer> {
  return Buffer.from(html, "utf8");
}
