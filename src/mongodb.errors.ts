import {type z} from 'zod';

export class MongodbError extends Error {
    public readonly cause?: Error;

    public constructor(cause?: Error, message?: string) {
        super(message);
        this.cause = cause;
    }
}

export class MongodbRepositoryError extends MongodbError {
    public readonly collectionName: string;

    /**
     * @param {string} collectionName
     * @param {Error} [cause]
     * @param {string} [message]
     */
    public constructor(collectionName: string, cause?: Error, message?: string) {
        super(cause ?? undefined, message ?? `Error while working with collection "${collectionName}" repository`);

        this.collectionName = collectionName;
    }
}

export class MongodbRepositoryDocumentError extends MongodbRepositoryError {
    public readonly id?: string | undefined | null;
    public readonly issues: z.core.$ZodIssue[];

    /**
     * @param {string} collectionName
     * @param {string | undefined | null} [id]
     * @param {z.core.$ZodIssue[]} [issues]
     * @param {Error} [cause]
     * @param {string} [message]
     */
    public constructor(
        collectionName: string,
        id?: string | undefined | null,
        issues?: z.core.$ZodIssue[],
        cause?: Error,
        message?: string
    ) {
        super(collectionName, cause, message ?? `Invalid document in collection ${collectionName}`);

        this.id = id;
        this.issues = issues ?? [];
    }
}
