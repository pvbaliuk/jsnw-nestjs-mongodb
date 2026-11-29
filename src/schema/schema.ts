import {ObjectId} from 'mongodb';
import {z} from 'zod';

import {bson} from './bson';

export const baseShape = {
    _id: bson.objectId.default(() => new ObjectId()),
    _version: z.int().min(0).default(0),
};

export type BaseShape = typeof baseShape;
