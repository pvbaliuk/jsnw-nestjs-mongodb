import {ObjectId} from 'mongodb';
import {z} from 'zod';

const objectId = z
    .custom<string | ObjectId>()
    .refine(v => ObjectId.isValid(v), {error: 'Invalid ObjectId'})
    .transform(v => new ObjectId(v));

export const bson = {
    objectId,
};
