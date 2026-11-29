// UI-only modules GO sheets import: nothing here is used to compute values. JSX elements keep their props
// (Translate ns/key18) so condition names can be looked up in GO's translations.
const any: unknown = new Proxy(function () { return any }, { get: (_t, p) => (p === Symbol.toPrimitive ? () => '' : p === 'then' ? undefined : p === 'toJSON' ? () => null : any), apply: () => any })
export default any
export const ImgIcon = any, SqBadge = any, ColorText = any, weaponAsset = any, artifactDefIcon = any, imgAssets = any
export const artifactAsset = any, characterAsset = any, iconAsset = any
export const Translate = 'Translate'
const el = (type: unknown, props: Record<string, unknown>) => (type === 'Translate' ? { tr: { ns: props.ns, key: props.key18, values: props.values } } : props?.children ?? null)
export const jsx = el, jsxs = el, jsxDEV = el, Fragment = 'Fragment'
