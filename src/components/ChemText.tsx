function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

// 只把这些真实元素符号当化学式，避免把变量 A/B/C/D 也转成下标。
const ELEMENTS =
  'H|O|N|C|S|P|Cl|Na|Mg|Al|Si|K|Ca|Fe|Cu|Zn|Ag|Ba|Mn|Br|I|F|Li|Be|B|Cr|Ni|Pb|Hg|Sn|Pt|Au|He|Ne|Ar|Xe|Kr'

const SUB_RE = new RegExp(`(${ELEMENTS})(\\d+)`, 'g')
const SUP_RE = new RegExp(`(${ELEMENTS})([+\\-])(?![A-Za-z0-9])`, 'g')

/**
 * 把化学式渲染成下标/上标。
 * H2O → H₂O，Fe3O4 → Fe₃O₄，H+ → H⁺。
 * 只认白名单元素，变量（A/B/C/D）保持原样。
 */
export function renderChemHtml(text: string): string {
  let html = escapeHtml(text)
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
