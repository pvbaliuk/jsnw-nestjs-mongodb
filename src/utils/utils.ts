import {ObjectId, type MongoClientOptions} from 'mongodb';

type ObjectIdLike = {
    id: string | Uint8Array;
    __id?: string;
    toHexString(): string;
};

/**
 * @param {string | ObjectId | ObjectIdLike | Uint8Array} id
 * @returns {ObjectId}
 * @throws {TypeError} If passed `id` is not a valid ObjectId
 */
export function coerceObjectId(id: string | ObjectId | ObjectIdLike | Uint8Array): ObjectId {
    if (ObjectId.isValid(id)) return new ObjectId(id);
    throw new TypeError(`Invalid argument "id". Expected string, ObjectId, Uint8Array, got: ${typeof id}`);
}

/**
 * @deprecated Use `ignoreUndefined: true` option in {@link MongoClientOptions.ignoreUndefined}
 * @param {object} o
 * @returns {object}
 */
export function stripUndefinedFields(o: object): object {
    if (typeof o !== 'object' || o === null) throw new TypeError(`Invalid argument type`);

    const proto = Object.getPrototypeOf(o);
    if (proto !== Object.prototype && proto !== null) throw new TypeError(`Invalid argument type`);

    return Object.fromEntries(Object.entries(o).filter(([k, v]) => v !== undefined));
}
