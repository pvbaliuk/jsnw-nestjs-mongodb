import {Inject, type OnModuleDestroy, type OnModuleInit} from '@nestjs/common';
import {
    Db,
    Collection,
    ObjectId,
    type Abortable,
    type Filter,
    type FindOptions,
    type IndexDescription,
    type OptionalUnlessRequiredId,
    type UpdateFilter,
    type Document,
} from 'mongodb';
import {z} from 'zod';

import {MongodbErrors} from '../errors';
import {type DocumentSchema} from '../mongodb.schemas';
import {coerceObjectId} from '../mongodb.utils';
import {buildVersionedUpdate, runVersionedUpdate, VERSIONED_UPDATE_ATTEMPTS, VersionedMutate} from './versioned-update';

/**
 * @template {DocumentSchema} TSchema
 * @template {z.input<TSchema>} TIn
 * @template {z.output<TSchema>} TOut
 */
export class MongodbRepository<
    TSchema extends DocumentSchema = DocumentSchema,
    TIn extends z.input<TSchema> = z.input<TSchema>,
    TOut extends z.output<TSchema> = z.output<TSchema>,
>
    implements OnModuleInit, OnModuleDestroy
{
    @Inject(Db)
    declare protected readonly db: Db;

    declare protected readonly collection: Collection<TOut>;

    /**
     * @param {string} collectionName
     * @param {TSchema} documentSchema
     */
    public constructor(
        protected readonly collectionName: string,
        protected readonly documentSchema: TSchema
    ) {
        this.collection = this.db.collection<TOut>(this.collectionName);
    }

    public async onModuleInit(): Promise<void> {
        await this.ensureIndexes();
    }

    public async onModuleDestroy(): Promise<void> {}

    protected indexes(): IndexDescription[] {
        return [];
    }

    //region Public API

    public async findById(id: string | ObjectId, includeDeleted?: boolean): Promise<TOut | null> {
        return this.findOne({
            _id: coerceObjectId(id),
            deleted_at: includeDeleted ? undefined : {$ne: null},
        } as Filter<TOut>);
    }

    /**
     * @param {Filter<TOut>} filter
     * @returns {Promise<TOut | null>}
     */
    public async findOne(filter: Filter<TOut>): Promise<TOut | null> {
        const raw = await this.collection.findOne(filter);
        return raw ? this.parse(raw) : null;
    }

    /**
     * @param {Filter<TOut>} filter
     * @param {FindOptions} [options]
     * @returns {Promise<TOut[]>}
     */
    public async findMany(filter: Filter<TOut>, options?: FindOptions): Promise<Array<TOut>> {
        const cursor = this.collection.find(filter, options);
        const raw = await cursor.toArray();
        return raw.map(rawDocument => this.parse(rawDocument));
    }

    /**
     * @param {TIn} rawDocument
     * @returns {Promise<TOut>}
     */
    public async insert(rawDocument: TIn): Promise<TOut> {
        const parsed = this.parse(rawDocument);
        await this.collection.insertOne(parsed as OptionalUnlessRequiredId<TOut>);
        return parsed;
    }

    /**
     * @param {string | ObjectId} id
     * @param {VersionedMutate<TOut>} mutate
     * @returns {Promise<TOut | null>}
     * @throws {MongodbErrors.ConflictError}
     */
    public async updateVersioned(id: string | ObjectId, mutate: VersionedMutate<TOut>): Promise<TOut | null> {
        const coercedId = coerceObjectId(id);
        const result = await runVersionedUpdate<TOut>(
            {
                read: () => this.findById(coercedId),
                write: async (document, patch) => {
                    const now = new Date();
                    const merged = this.parse({...document, ...patch, updated_at: now}) as Record<string, unknown>;
                    const {filter, update} = buildVersionedUpdate(document, patch, merged, now);

                    const rawDocument = await this.db
                        .collection(this.collectionName)
                        .findOneAndUpdate(filter, update, {returnDocument: 'after'});

                    return rawDocument ? this.parse(rawDocument) : null;
                },
            },
            mutate
        );

        switch (result.status) {
            case 'updated':
            case 'unchanged':
                return result.document;
            case 'not_found':
                return null;
            case 'conflict':
                throw new MongodbErrors.ConflictError({
                    message: `Version conflict in ${this.collectionName} collection after ${VERSIONED_UPDATE_ATTEMPTS} attempts`,
                    context: {
                        entity: this.collectionName,
                        field: '_version',
                        value: {_id: coercedId.toHexString(), expectedVersion: result.expectedVersion},
                    },
                });
        }
    }

    //endregion

    //region Internals

    /**
     * @private
     * @param {unknown} rawDocument
     * @returns {TOut}
     * @throws {MongodbErrors.DocumentError}
     */
    private parse(rawDocument: unknown): TOut {
        const {data, success, error} = this.documentSchema.safeParse(rawDocument);
        if (success) return data as TOut;

        const id = (rawDocument as {_id?: unknown} | null)?._id;
        throw new MongodbErrors.DocumentError({
            context: {
                id: (id as any) ?? undefined,
                collectionName: this.collectionName,
            },
            cause: error,
        });
    }

    /**
     * @private
     * @returns {Promise<void>}
     * @throws {MongodbErrors.CollectionIndexesError}
     */
    private async ensureIndexes(): Promise<void> {
        const indexes = this.indexes();
        if (indexes.length === 0) return;

        const promises = await Promise.allSettled(indexes.map(index => this.collection.createIndexes([index])));
        const problematicIndexes: [IndexDescription, Error][] = [];

        for (let i = 0; i < promises.length; i++) {
            const index = indexes[i],
                res = promises[i];

            if (res.status === 'fulfilled') continue;
            problematicIndexes.push([index, res.reason]);
        }

        if (problematicIndexes.length > 0)
            throw new MongodbErrors.CollectionIndexesError({
                context: {
                    collectionName: this.collectionName,
                    indexes: problematicIndexes.map(([index, error]) => ({
                        name: index.name,
                        key: index.key instanceof Map ? Object.fromEntries(index.key) : index.key,
                        cause: error,
                    })),
                },
            });
    }

    //endregion
}
