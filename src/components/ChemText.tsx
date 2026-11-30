function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

// 真实元素符号（用于下标渲染）
const ELEMENTS =
  'H|O|N|C|S|P|Cl|Na|Mg|Al|Si|K|Ca|Fe|Cu|Zn|Ag|Ba|Mn|Br|I|F|Li|Be|B|Cr|Ni|Pb|Hg|Sn|Pt|Au|He|Ne|Ar|Xe|Kr'

// 常见多原子离子：数字是下标、电荷是上标
const COMPLEX_IONS: Array<[RegExp, string]> = [
  [/SO42-/g, 'SO<sub>4</sub><sup>2-</sup>'],
  [/CO32-/g, 'CO<sub>3</sub><sup>2-</sup>'],
  [/PO43-/g, 'PO<sub>4</sub><sup>3-</sup>'],
  [/NH4\+/g, 'NH<sub>4</sub><sup>+</sup>'],
  [/OH-/g, 'OH<sup>-</sup>'],
  [/NO3-/g, 'NO<sub>3</sub><sup>-</sup>'],
  [/HCO3-/g, 'HCO<sub>3</sub><sup>-</sup>'],
  [/HSO4-/g, 'HSO<sub>4</sub><sup>-</sup>'],
  [/MnO4-/g, 'MnO<sub>4</sub><sup>-</sup>'],
  [/ClO3-/g, 'ClO<sub>3</sub><sup>-</sup>'],
]

// 单原子离子：元素 + 可选数字电荷（Fe3+ / Mg2+ / O2- / H+ / Cl-）
const ION_RE = /([A-Z][a-z]?)(\d*[+\-]{1,2})(?![A-Za-z0-9])/g
// 括号后的数字 → 下标（Ca(OH)2）
const PAREN_SUB_RE = /\)(\d+)/g
// 元素 + 数字 → 下标（H2O / Fe3O4 / C6H12O6）
const SUB_RE = new RegExp(`(${ELEMENTS})(\\d+)`, 'g')
// 兜底：元素 + 电荷 → 上标
const SUP_RE = new RegExp(`(${ELEMENTS})([+\\-])(?![A-Za-z0-9])`, 'g')

/**
 * 化学式渲染：
 * - 复杂离子：SO42- → SO₄²⁻、NH4+ → NH₄⁺、OH- → OH⁻；
 * - 单原子离子：Fe3+ → Fe³⁺、Mg2+ → Mg²⁺、O2- → O²⁻、H+ → H⁺；
 * - 括号下标：Ca(OH)2 → Ca(OH)₂；
 * - 元素下标：H2O → H₂O、Fe3O4 → Fe₃O₄、C6H12O6 → C₆H₁₂O₆；
 * - 系数不转：2H2O → 2H₂O；
 * - 变量字母（A/B/C/D/T/X/R）的电荷也上标：A2+ → A²⁺、T2- → T²⁻。
 */
export function renderChemHtml(text: string): string {
  let html = escapeHtml(text)
  for (const [pattern, replacement] of COMPLEX_IONS) {
    html = html.replace(pattern, replacement)
  }
  html = html.replace(ION_RE, '$1<sup>$2</sup>')
  html = html.replace(PAREN_SUB_RE, ')<sub>$1</sub>')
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
