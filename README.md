# @jsnw/nestjs-mongodb

Thin NestJS integration for the official MongoDB driver, plus a few zod helpers for document schemas.

The library does not wrap collections or queries: you work with the native `MongoClient`, `Db` and `Collection`.

## Installation

```bash
pnpm add @jsnw/nestjs-mongodb mongodb @nestjs/common@11 @nestjs/core@11
```

## Module

```ts
import {Module} from '@nestjs/common';
import {MongodbModule} from '@jsnw/nestjs-mongodb';

@Module({
    imports: [
        MongodbModule.forRoot({
            host: 'localhost',
            port: 27017,
            db: 'app',
            autoConnect: true,
        }),
    ],
})
export class AppModule {}
```

| Option          | Type                 | Description                                                    |
|-----------------|----------------------|----------------------------------------------------------------|
| `host`          | `string`             | Server host                                                    |
| `port`          | `number`             | Server port                                                    |
| `db`            | `string`             | Default database                                               |
| `clientOptions` | `MongoClientOptions` | Passed to `MongoClient` as is                                  |
| `autoConnect`   | `boolean`            | Connect on startup. Otherwise the driver connects on first use |

The module is global and provides `MongoClient` and `Db`. The client is closed on application shutdown (requires
`app.enableShutdownHooks()`).

```ts
import {Injectable} from '@nestjs/common';
import {Collection, Db} from 'mongodb';

@Injectable()
export class UsersService {
    private readonly users: Collection<User>;

    public constructor(db: Db) {
        this.users = db.collection<User>('users');
    }
}
```

### `ignoreUndefined`

Unlike the driver, the module enables `ignoreUndefined` by default: fields set to `undefined` are not sent to the
server. This applies to filters too:

```ts
await users.deleteMany({userId: undefined}); // sent as deleteMany({}): deletes every document
```

Pass `clientOptions: {ignoreUndefined: false}` to restore the driver behavior (`undefined` is sent as `null`).

## Schemas

Helpers for zod v4 document schemas:

```ts
import {z} from 'zod';
import {bson, defineDocument, withSoftDelete, withTimestamps} from '@jsnw/nestjs-mongodb';

export const userSchema = defineDocument({
    ...withTimestamps(),
    ...withSoftDelete(),
    email: z.email(),
    managerId: bson.objectId.optional(),
});

export type User = z.output<typeof userSchema>;
export type NewUser = z.input<typeof userSchema>;

await users.insertOne(userSchema.parse(input));
const user = userSchema.parse(await users.findOne({email}));
```

| Helper             | Fields                                                                             |
|--------------------|------------------------------------------------------------------------------------|
| `defineDocument`   | `_id: ObjectId` (default: new `ObjectId`), `_version: int >= 0` (default: `0`)     |
| `withTimestamps()` | `created_at: Date`, `updated_at: Date` (default: current date)                     |
| `withSoftDelete()` | `deleted_at: Date \| null` (default: `null`)                                       |
| `bson.objectId`    | Accepts an `ObjectId` or a valid ObjectId string, outputs an `ObjectId`            |

The helpers only describe fields. Keeping `_version`, `updated_at` and `deleted_at` up to date in your updates is your
responsibility.

Defaults apply on every `parse`, including reads: a stored document without `created_at` gets the current date.

## Utilities

- `coerceObjectId(id)`: returns an `ObjectId` from an `ObjectId`, a string or bytes; throws `TypeError` for invalid
  input.
- `stripUndefinedFields(object)`: **deprecated**, use `ignoreUndefined` instead.

## License

MIT
