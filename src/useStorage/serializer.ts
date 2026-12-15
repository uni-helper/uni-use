export interface Serializer<T> {
  read: (raw: string) => T
  write: (value: T) => string
}

export type DataType = string | number | boolean | object | null

export type SerializerType = 'any' | 'boolean' | 'date' | 'map' | 'number' | 'object' | 'set' | 'string'

export function guessSerializerType<T extends DataType>(
  raw: T,
): SerializerType {
  return raw == null
    ? 'any'
    : raw instanceof Set
      ? 'set'
      : raw instanceof Map
        ? 'map'
        : raw instanceof Date
          ? 'date'
          : typeof raw === 'boolean'
            ? 'boolean'
            : typeof raw === 'string'
              ? 'string'
              : typeof raw === 'object'
                ? 'object'
                : Number.isNaN(raw)
                  ? 'any'
                  : 'number'
}

const StorageSerializers: Record<SerializerType, Serializer<unknown>> = {
  boolean: {
    read: raw => raw === 'true',
    write: value => String(value),
  },
  object: {
    read: raw => JSON.parse(raw),
    write: value => JSON.stringify(value),
  },
  number: {
    read: raw => Number.parseFloat(raw),
    write: value => String(value),
  },
  any: {
    read: raw => raw,
    write: value => String(value),
  },
  string: {
    read: raw => raw,
    write: value => String(value),
  },
  map: {
    read: raw => new Map(JSON.parse(raw) as Iterable<[unknown, unknown]>),
    write: value => JSON.stringify([
      ...(value as Map<unknown, unknown>).entries(),
    ]),
  },
  set: {
    read: raw => new Set(JSON.parse(raw) as Iterable<unknown>),
    write: value => JSON.stringify([...(value as Set<unknown>)]),
  },
  date: {
    read: raw => new Date(raw),
    write: value => (value as Date).toISOString(),
  },
}

export function getDefaultSerializer<T>(type: SerializerType): Serializer<T> {
  return StorageSerializers[type] as unknown as Serializer<T>
}
