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

const READABLE_META = '$moducore'

// 一般 JSON 值保持原貌；只有特殊型別與共享／循環引用加入局部標記。
export async function encodeReadableArchive(value) {
  const counts = new WeakMap()
  const expanded = new WeakSet()
  function count(item) {
    if (item === null || typeof item !== 'object') return
    counts.set(item, (counts.get(item) || 0) + 1)
    if (expanded.has(item)) return
    expanded.add(item)
    if (Array.isArray(item)) item.forEach(count)
    else if (item instanceof Map) for (const [key, entry] of item) { count(key); count(entry) }
    else if (item instanceof Set) for (const entry of item) count(entry)
    else if (ArrayBuffer.isView(item)) count(item.buffer)
    else if (!(item instanceof Date) && !(item instanceof RegExp) && !(item instanceof Blob) && !(item instanceof ArrayBuffer)) Object.values(item).forEach(count)
  }
  count(value)

  const ids = new WeakMap()
  let nextId = 1
  const meta = (type, extra = {}) => ({ [READABLE_META]: { version: 1, type, ...extra } })
  async function encode(item) {
    if (item === null || typeof item === 'string' || typeof item === 'boolean') return item
    if (typeof item === 'number') return Number.isFinite(item) && !Object.is(item, -0) ? item : meta('Number', { value: Object.is(item, -0) ? '-0' : String(item) })
    if (item === undefined) return meta('Undefined')
    if (typeof item === 'bigint') return meta('BigInt', { value: String(item) })

    const shared = (counts.get(item) || 0) > 1
    if (shared && ids.has(item)) return meta('Reference', { id: ids.get(item) })
    const id = shared ? nextId++ : undefined
    if (shared) ids.set(item, id)
    const identity = id === undefined ? {} : { id }

    if (item instanceof Date) return meta('Date', { ...identity, value: Number.isNaN(item.getTime()) ? null : item.toISOString() })
    if (item instanceof RegExp) return meta('RegExp', { ...identity, source: item.source, flags: item.flags })
    if (item instanceof Blob) {
      const bytes = new Uint8Array(await item.arrayBuffer())
      let binary = ''
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
      return meta('Blob', { ...identity, value: btoa(binary), mime: item.type, name: item instanceof File ? item.name : null, modified: item instanceof File ? item.lastModified : null })
    }
    if (item instanceof ArrayBuffer) {
      const bytes = new Uint8Array(item)
      let binary = ''
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
      return meta('ArrayBuffer', { ...identity, value: btoa(binary) })
    }
    if (ArrayBuffer.isView(item)) return meta('View', { ...identity, name: item.constructor.name, buffer: await encode(item.buffer), offset: item.byteOffset, length: item instanceof DataView ? item.byteLength : item.length })
    if (item instanceof Map) {
      const entries = []
      for (const [key, entry] of item) entries.push([await encode(key), await encode(entry)])
      return meta('Map', { ...identity, value: entries })
    }
    if (item instanceof Set) {
      const entries = []
      for (const entry of item) entries.push(await encode(entry))
      return meta('Set', { ...identity, value: entries })
    }
    if (Array.isArray(item)) {
      const entries = []
      for (const entry of item) entries.push(await encode(entry))
      return shared ? meta('Array', { id, value: entries }) : entries
    }
    if (Object.getPrototypeOf(item) !== Object.prototype && Object.getPrototypeOf(item) !== null) throw new Error('備份遇到尚未支援的資料型別。')
    const object = {}
    for (const [key, entry] of Object.entries(item)) object[key] = await encode(entry)
    return shared || Object.hasOwn(item, READABLE_META) ? meta('Object', { ...identity, value: object }) : object
  }
  return encode(value)
}

export function decodeReadableArchive(archive) {
  const references = new Map()
  const register = (descriptor, value) => {
    if (descriptor.id !== undefined) references.set(descriptor.id, value)
    return value
  }
  function decode(item) {
    if (item === null || typeof item !== 'object') return item
    if (Array.isArray(item)) return item.map(decode)
    const descriptor = item[READABLE_META]
    if (!descriptor || descriptor.version !== 1 || typeof descriptor.type !== 'string') {
      return Object.fromEntries(Object.entries(item).map(([key, value]) => [key, decode(value)]))
    }
    if (descriptor.type === 'Reference') {
      if (!references.has(descriptor.id)) throw new Error('備份引用無效。')
      return references.get(descriptor.id)
    }
    if (descriptor.type === 'Undefined') return undefined
    if (descriptor.type === 'BigInt') return BigInt(descriptor.value)
    if (descriptor.type === 'Number') return descriptor.value === '-0' ? -0 : Number(descriptor.value)
    if (descriptor.type === 'Date') return register(descriptor, descriptor.value === null ? new Date(NaN) : new Date(descriptor.value))
    if (descriptor.type === 'RegExp') return register(descriptor, new RegExp(descriptor.source, descriptor.flags))
    if (descriptor.type === 'ArrayBuffer') return register(descriptor, Uint8Array.from(atob(descriptor.value), character => character.charCodeAt(0)).buffer)
    if (descriptor.type === 'Blob') {
      const bytes = Uint8Array.from(atob(descriptor.value), character => character.charCodeAt(0))
      return register(descriptor, descriptor.name === null ? new Blob([bytes], { type: descriptor.mime }) : new File([bytes], descriptor.name, { type: descriptor.mime, lastModified: descriptor.modified }))
    }
    if (descriptor.type === 'Object') {
      const result = register(descriptor, {})
      for (const [key, value] of Object.entries(descriptor.value)) result[key] = decode(value)
      return result
    }
    if (descriptor.type === 'Array') {
      const result = register(descriptor, [])
      for (const value of descriptor.value) result.push(decode(value))
      return result
    }
    if (descriptor.type === 'Map') {
      const result = register(descriptor, new Map())
      for (const [key, value] of descriptor.value) result.set(decode(key), decode(value))
      return result
    }
    if (descriptor.type === 'Set') {
      const result = register(descriptor, new Set())
      for (const value of descriptor.value) result.add(decode(value))
      return result
    }
    if (descriptor.type === 'View') {
      const types = { Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array, DataView }
      if (!Object.hasOwn(types, descriptor.name)) throw new Error('備份二進位型別無效。')
      return register(descriptor, new types[descriptor.name](decode(descriptor.buffer), descriptor.offset, descriptor.length))
    }
    throw new Error('備份資料型別無效。')
  }
  return decode(archive)
}
