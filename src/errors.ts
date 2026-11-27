import {createErrors, createRootError} from '@jsnw/errors';

import {IndexKey} from './mongodb.types';

const Error = createRootError(Symbol.for('@jsnw/nestjs-mongodb:error'), '@Jsnw/NestjsMongodbError');
const commonErrors = createErrors(Error);

export const MongodbErrors = {
    Error,
    ConflictError: commonErrors.ConflictError,
    RepositoryError: class extends Error.named('RepositoryError')<{
        collectionName: string;
    }> {
        public override getMessage(): string {
            return `Error while working with collection ${this.context.collectionName} repository`;
        }
    },
    DocumentError: class extends Error.named('DocumentError')<{
        id?: string;
        collectionName?: string;
    }> {
        public override getMessage(): string {
            return (
                (this.context.collectionName
                    ? `Invalid document in collection ${this.context.collectionName}`
                    : `Invalid document`) + (this.context.id ? ` (id: ${this.context.id})` : '')
            );
        }
    },
    CollectionIndexesError: class extends Error.named('CollectionIndexesError')<{
        collectionName: string;
        indexes: Array<{
            name?: string;
            key?: IndexKey;
            cause?: Error;
        }>;
    }> {
        public override getMessage(): string {
            return `Indexes error (+${this.context.indexes.length}) in collection ${this.context.collectionName}`;
        }
    },
};
