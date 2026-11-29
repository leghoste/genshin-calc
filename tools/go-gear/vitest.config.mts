// Loads Genshin Optimizer's weapon and artifact sheets (MIT) to read their formula data; UI modules are stubbed.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const GO = path.resolve(here, '../../.cache/go/libs')
const stub = path.resolve(here, 'stub.ts')
export default {
  root: here,
  resolve: {
    alias: [
      { find: '@genshin-optimizer/common/util', replacement: `${GO}/common/util/src/index.ts` },
      { find: '@genshin-optimizer/gi/consts', replacement: `${GO}/gi/consts/src/index.ts` },
      { find: '@genshin-optimizer/gi/keymap', replacement: `${GO}/gi/keymap/src/index.ts` },
      { find: '@genshin-optimizer/gi/stats', replacement: `${GO}/gi/stats/src/index.ts` },
      { find: '@genshin-optimizer/gi/wr-types', replacement: `${GO}/gi/wr-types/src/index.ts` },
      { find: '@genshin-optimizer/gi/wr', replacement: `${GO}/gi/wr/src/index.ts` },
      { find: /^@genshin-optimizer\/.*/, replacement: stub },
      { find: /^(fflate|react-i18next|i18next|react|@emotion\/.*|@mui\/.*)$/, replacement: stub },
    ],
  },
  test: { include: ['extract.test.ts'], testTimeout: 600000 },
}
