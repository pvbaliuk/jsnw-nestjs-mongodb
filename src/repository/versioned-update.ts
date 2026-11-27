import {Filter, ObjectId} from 'mongodb';

export const VERSIONED_UPDATE_ATTEMPTS = 3;

const MANAGED_FIELDS = ['_id', '_version', 'created_at', 'updated_at'] as const;
const MANAGED_FIELDS_SET: ReadonlySet<string> = new Set(MANAGED_FIELDS);

export type ManagedField = (typeof MANAGED_FIELDS)[number];
export type VersionedDocument = {_id: ObjectId; _version: number};

export type VersionedPatch<D> = Partial<Omit<D, ManagedField>>;
export type VersionedMutate<D> = (document: D) => VersionedPatch<D> | null;

export type VersionedUpdateOps<D extends VersionedDocument> = {
    read(): Promise<D | null>;
    write(document: D, patch: VersionedPatch<D>): Promise<D | null>;
};

export type VersionedUpdateDocument = {
    $set: Record<string, unknown>;
    $unset?: Record<string, ''>;
    $inc: {_version: 1};
};

export type VersionedUpdateResult<D> =
    | {status: 'updated' | 'unchanged'; document: D}
    | {status: 'not_found'}
    | {status: 'conflict'; expectedVersion: number};

/**
 * Optimistic-lock loop: read → mutate → conditional write; on a lost race re-reads and calls `mutate` again, up to
 * {@link VERSIONED_UPDATE_ATTEMPTS} attempts, no jitter (ADR-0003).
 *
 * @template {VersionedDocument} D
 * @param {VersionedUpdateOps<D>} ops
 * @param {VersionedMutate<D>} mutate
 * @param {number} [attempts]
 * @returns {Promise<VersionedUpdateResult<D>>}
 */
export async function runVersionedUpdate<D extends VersionedDocument>(
    ops: VersionedUpdateOps<D>,
    mutate: VersionedMutate<D>,
    attempts: number = VERSIONED_UPDATE_ATTEMPTS
): Promise<VersionedUpdateResult<D>> {
    let expectedVersion = -1;

    for (let attempt = 0; attempt < attempts; attempt++) {
        const document = await ops.read();
        if (!document) return {status: 'not_found'};

        const patch = mutate(document);
        if (patch === null) return {status: 'unchanged', document};

        expectedVersion = document._version;
        const updated = await ops.write(document, patch);
        if (updated) return {status: 'updated', document};
    }

    return {status: 'conflict', expectedVersion};
}

/**
 * Builds the filter and update document of a versioned write. `merged` is the already validated document (schema
 * defaults/transforms applied); only keys present in `patch` (plus `updated_at`) are written, keys that became
 * `undefined` are unset.
 *
 * @param {VersionedDocument} doc Document the patch was computed from
 * @param {object} patch
 * @param {Record<string, unknown>} merged Validated `{...doc, ...patch, updated_at}`
 * @param {Date} now
 * @returns {{filter: {_id: ObjectId; _version: number}; update: VersionedUpdateDocument}}
 */
export function buildVersionedUpdate(
    doc: VersionedDocument,
    patch: object,
    merged: Record<string, unknown>,
    now: Date
): {filter: {_id: ObjectId; _version: number}; update: VersionedUpdateDocument} {
    const $set: Record<string, unknown> = {};
    const $unset: Record<string, ''> = {};

    for (const key of Object.keys(patch)) {
        if (isManagedField(key)) continue;

        const value = merged[key];
        if (value === undefined) $unset[key] = '';
        else $set[key] = value;
    }

    $set.updated_at = now;

    const update: VersionedUpdateDocument = {$set, $inc: {_version: 1}};
    if (Object.keys($unset).length > 0) update.$unset = $unset;

    return {filter: {_id: doc._id, _version: doc._version}, update};
}

/**
 * @param {string} key
 * @returns {key is ManagedField}
 */
function isManagedField(key: string): key is ManagedField {
    return MANAGED_FIELDS_SET.has(key);
}
