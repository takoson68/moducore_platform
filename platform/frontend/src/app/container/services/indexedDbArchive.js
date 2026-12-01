// 使用圖結構保存 IndexedDB 的 structured-clone 型別與循環引用。
export async function encodeArchive(value) {
  const nodes = []
  const seen = new Map()
  async function encode(item) {
    if (item === null || typeof item === 'string' || typeof item === 'boolean') return item
    if (typeof item === 'number') return Object.is(item, -0) ? { scalar: '-0' } : Number.isFinite(item) ? item : { scalar: String(item) }
    if (item === undefined) return { scalar: 'undefined' }
    if (typeof item === 'bigint') return { scalar: 'bigint', value: String(item) }
    if (seen.has(item)) return { ref: seen.get(item) }
    const id = nodes.length
    seen.set(item, id)
    nodes.push(null)
    let node
    if (item instanceof Date) node = { type: 'Date', value: String(item.getTime()) }
    else if (item instanceof RegExp) node = { type: 'RegExp', source: item.source, flags: item.flags }
    else if (item instanceof Blob) {
      const bytes = new Uint8Array(await item.arrayBuffer())
      let binary = ''
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
      node = { type: 'Blob', value: btoa(binary), mime: item.type, name: item instanceof File ? item.name : null, modified: item instanceof File ? item.lastModified : null }
    } else if (item instanceof ArrayBuffer) {
      const bytes = new Uint8Array(item)
      let binary = ''
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
      node = { type: 'ArrayBuffer', value: btoa(binary) }
    } else if (ArrayBuffer.isView(item)) node = { type: 'View', name: item.constructor.name, buffer: await encode(item.buffer), offset: item.byteOffset, length: item instanceof DataView ? item.byteLength : item.length }
    else if (item instanceof Map) {
      node = { type: 'Map', value: [] }
      for (const [key, entry] of item) node.value.push([await encode(key), await encode(entry)])
    } else if (item instanceof Set) {
      node = { type: 'Set', value: [] }
      for (const entry of item) node.value.push(await encode(entry))
    } else if (Array.isArray(item)) {
      node = { type: 'Array', value: [] }
      for (const entry of item) node.value.push(await encode(entry))
    } else {
      if (Object.getPrototypeOf(item) !== Object.prototype && Object.getPrototypeOf(item) !== null) throw new Error('備份遇到尚未支援的資料型別。')
      node = { type: 'Object', value: [] }
      for (const [key, entry] of Object.entries(item)) node.value.push([key, await encode(entry)])
    }
    nodes[id] = node
    return { ref: id }
  }
  const root = await encode(value)
  return { codec: 1, root, nodes }
}

export function decodeArchive(archive) {
  if (archive?.codec !== 1 || !Array.isArray(archive.nodes)) throw new Error('備份編碼無效。')
  const values = new Map()
  function decode(item) {
    if (item === null || typeof item !== 'object') return item
    if (item.scalar) {
      if (item.scalar === 'undefined') return undefined
      if (item.scalar === 'bigint') return BigInt(item.value)
      if (['NaN', 'Infinity', '-Infinity', '-0'].includes(item.scalar)) return Number(item.scalar)
      throw new Error('備份純量型別無效。')
    }
    const id = item.ref
    if (!Number.isInteger(id) || id < 0 || id >= archive.nodes.length) throw new Error('備份引用無效。')
    if (values.has(id)) return values.get(id)
    const node = archive.nodes[id]
    let result
    switch (node.type) {
      case 'Object': result = {}; break
      case 'Array': result = []; break
      case 'Map': result = new Map(); break
      case 'Set': result = new Set(); break
      case 'Date': result = new Date(Number(node.value)); break
      case 'RegExp': result = new RegExp(node.source, node.flags); break
      case 'ArrayBuffer': result = Uint8Array.from(atob(node.value), character => character.charCodeAt(0)).buffer; break
      case 'Blob': {
        const bytes = Uint8Array.from(atob(node.value), character => character.charCodeAt(0))
        result = node.name === null ? new Blob([bytes], { type: node.mime }) : new File([bytes], node.name, { type: node.mime, lastModified: node.modified })
        break
      }
      case 'View': {
        const types = { Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array, DataView }
        if (!Object.hasOwn(types, node.name)) throw new Error('備份二進位型別無效。')
        result = new types[node.name](decode(node.buffer), node.offset, node.length)
        break
      }
      default: throw new Error('備份資料型別無效。')
    }
    values.set(id, result)
    if (node.type === 'Object') for (const [key, entry] of node.value) Object.defineProperty(result, key, { value: decode(entry), enumerable: true, writable: true, configurable: true })
    if (node.type === 'Array') for (const entry of node.value) result.push(decode(entry))
    if (node.type === 'Map') for (const [key, entry] of node.value) result.set(decode(key), decode(entry))
    if (node.type === 'Set') for (const entry of node.value) result.add(decode(entry))
    return result
  }
  return decode(archive.root)
}
