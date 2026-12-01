/// <reference types="vite/client" />
// the Atlas imports data files whole, past the bundle's slimming (vite.config.ts)
declare module '*.json?atlas' {
  const value: unknown
  export default value
}
// the site's version from package.json (vite.config.ts)
declare const __APP_VERSION__: string
