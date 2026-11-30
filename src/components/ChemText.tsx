function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

// 真实元素符号（用于下标渲染）
const ELEMENTS =
  'H|O|N|C|S|P|Cl|Na|Mg|Al|Si|K|Ca|Fe|Cu|Zn|Ag|Ba|Mn|Br|I|F|Li|Be|B|Cr|Ni|Pb|Hg|Sn|Pt|Au|He|Ne|Ar|Xe|Kr'

// 1) 离子电荷：元素或变量字母 + 可选数字 + +/-，整体上标（Mg2+ / A2+ / H+ / T2-）
const ION_RE = /([A-Z][a-z]?)(\d*[+\-]{1,2})(?![A-Za-z0-9])/g
// 2) 真实元素 + 数字 → 下标（H2O / Fe3O4）
const SUB_RE = new RegExp(`(${ELEMENTS})(\\d+)`, 'g')
// 3) 剩余真实元素 + 电荷（已被 1 覆盖，兜底）
const SUP_RE = new RegExp(`(${ELEMENTS})([+\\-])(?![A-Za-z0-9])`, 'g')

/**
 * 把化学式渲染成下标/上标：
 * - 离子（含变量字母）的电荷整体上标：Mg2+ → Mg²⁺，A2+ → A²⁺，T2- → T²⁻；
 * - 真实元素的数字下标：H2O → H₂O，Fe3O4 → Fe₃O₄；
 * - 变量字母本身不单独转下标（避免 A2 这种被误判）。
 */
export function renderChemHtml(text: string): string {
  let html = escapeHtml(text)
  html = html.replace(ION_RE, '$1<sup>$2</sup>')
  html = html.replace(SUB_RE, '$1<sub>$2</sub>')
  html = html.replace(SUP_RE, '$1<sup>$2</sup>')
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
