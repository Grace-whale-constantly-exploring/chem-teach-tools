import { ChemText } from './ChemText'

/**
 * 渲染题干：把 [[图1]] 这样的标记替换成图片，其余文本按化学式渲染。
 */
export function QuestionContent({
  content,
  images,
  className,
}: {
  content: string
  images?: Record<string, string>
  className?: string
}) {
  const parts = content.split(/(\[\[[^\]]+\]\])/g)
  return (
    <span className={className}>
      {parts.map((part, index) => {
        const match = part.match(/^\[\[([^\]]+)\]\]$/)
        if (match && images?.[match[1]]) {
          return (
            <img
              key={index}
              src={images[match[1]]}
              alt={match[1]}
              className="my-2 block max-h-64 max-w-full rounded border border-slate-200"
            />
          )
        }
        return <ChemText key={index} text={part} />
      })}
    </span>
  )
}
