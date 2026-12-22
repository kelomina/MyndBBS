import 'katex/dist/katex.min.css'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import rehypeSanitize from 'rehype-sanitize'
import { katexSanitizeSchema } from '../lib/markdown/mathSanitizeSchema'
import { remarkDisplayMath } from '../lib/markdown/markdownPlugins'

interface MarkdownContentProps {
  content: string
  preview?: boolean
}

/** Preview uses native MathML so the editor can keep its strict style policy.
 * Sanitize user markup before KaTeX generates trusted math elements in both views.
 */
export function MarkdownContent({ content, preview = false }: MarkdownContentProps) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath, remarkDisplayMath]}
      rehypePlugins={[
        [rehypeSanitize, katexSanitizeSchema],
        [rehypeKatex, { output: preview ? 'mathml' : 'htmlAndMathml' }],
      ]}
    >
      {content}
    </ReactMarkdown>
  )
}
