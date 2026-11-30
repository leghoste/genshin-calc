// Sections other than the calculator. For now they are previews: the layout each section will have, filled with the
// game data the site already carries where that is possible, and marked as a preview where the content is a sample.
import type { Lang } from '../core/engine/types'
import { Divider } from '../app/Brand'
import type { PageId } from './nav'
import { Atlas } from './Atlas'
import { Enemies } from './Enemies'
import { Library } from './Library'
import { Glossary } from './Glossary'

export function Page({ page, lang, onOpenCalc }: { page: Exclude<PageId, 'calc'>; lang: Lang; onOpenCalc: () => void }) {
  return (
    <main className={`page page-${page}`}>
      {page === 'library' && <Library lang={lang} onOpenCalc={onOpenCalc} />}
      {page === 'atlas' && <Atlas lang={lang} />}
      {page === 'enemies' && <Enemies lang={lang} />}
      {page === 'glossary' && <Glossary lang={lang} />}
      <Divider />
    </main>
  )
}
