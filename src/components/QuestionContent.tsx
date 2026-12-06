import { useState } from 'react'
import { ChemText } from './ChemText'

/**
 * 渲染题干：[[图1]] → 图片（点击放大），[[表1]] → HTML 表格，其余文本按化学式渲染。
 */
export function QuestionContent({
  content,
  images,
  tables,
  className,
}: {
  content: string
  images?: Record<string, string>
  tables?: Record<string, string>
  className?: string
}) {
  const [preview, setPreview] = useState<string | null>(null)
  const parts = content.split(/(\[\[[^\]]+\]\])/g)
  return (
    <span className={className}>
      {parts.map((part, index) => {
        const match = part.match(/^\[\[([^\]]+)\]\]$/)
        if (match) {
          const label = match[1]
          if (images?.[label]) {
            return (
              <img
                key={index}
                src={images[label]}
                alt={label}
                onClick={() => setPreview(images[label])}
                className="my-2 block w-full cursor-zoom-in rounded border border-slate-200"
              />
            )
          }
          if (tables?.[label]) {
            return (
              <span
                key={index}
                className="my-2 block overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: tables[label] }}
              />
            )
          }
        }
        return <ChemText key={index} text={part} />
      })}
      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setPreview(null)}
        >
          <img src={preview} alt="预览" className="max-h-full max-w-full" />
        </div>
      )}
    </span>
  )
}
