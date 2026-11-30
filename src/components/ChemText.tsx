function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * 把化学式渲染成下标/上标。
 * H2O → H₂O，SO42- → SO₄²⁻，H+ → H⁺。
 * 只处理明确的「元素+数字」「数字/元素+电荷」模式，避免大面积误伤。
 */
export function renderChemHtml(text: string): string {
  let html = escapeHtml(text)
  // 元素符号后的数字 → 下标（H2O、CO2、Fe3O4）
  html = html.replace(/([A-Z][a-z]?)(\d+)/g, '$1<sub>$2</sub>')
  // 电荷 → 上标（H+、OH-、SO42-、Ca2+）
  html = html.replace(/([A-Za-z0-9)\]])([+\-]{1,2})(?![A-Za-z0-9])/g, '$1<sup>$2</sup>')
  return html
}

export function ChemText({
  text,
  className,
}: {
  text: string
  className?: string
}) {
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: renderChemHtml(text) }}
    />
  )
}
