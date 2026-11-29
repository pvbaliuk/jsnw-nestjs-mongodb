import {z} from 'zod';

import {baseShape, type BaseShape} from './schema';
import {currentTimestamp} from './utils';

//region Shapes

type WithTimestampsShape = {
    created_at: z.ZodDefault<z.ZodDate>;
    updated_at: z.ZodDefault<z.ZodDate>;
};

/** @returns {WithTimestampsShape} */
export function withTimestamps(): WithTimestampsShape {
    return {
        created_at: z.date().default(currentTimestamp),
        updated_at: z.date().default(currentTimestamp),
    };
}

type WithSoftDeleteShape = {
    deleted_at: z.ZodDefault<z.ZodNullable<z.ZodDate>>;
};

/** @returns {WithSoftDeleteShape} */
export function withSoftDelete(): WithSoftDeleteShape {
    return {
        deleted_at: z.date().nullable().default(null),
    };
}

//endregion

export type DocumentSchema<Shape extends z.core.$ZodLooseShape = {}> = z.ZodObject<
    Omit<BaseShape, keyof Shape> & Shape,
    z.core.$strip
>;

/**
 * Creates a document schema: `shape` plus base fields `_id`, `_version`
 *
 * @template Shape
 * @param {Shape} shape
 * @returns {DocumentSchema<Shape>}
 */
export function defineDocument<Shape extends z.core.$ZodLooseShape & {[K in keyof BaseShape]?: never}>(
    shape: Shape
): DocumentSchema<Shape> {
    return z.object({
        ...baseShape,
        ...shape,
    }) as unknown as DocumentSchema<Shape>;
}
