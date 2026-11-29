import {Module, Global, type DynamicModule, type FactoryProvider, type OnApplicationShutdown} from '@nestjs/common';
import {Db, MongoClient} from 'mongodb';

import type {MongodbModuleOptions} from './mongodb.types';

@Global()
@Module({})
export class MongodbCoreModule implements OnApplicationShutdown {
    /**
     * @param {MongodbModuleOptions} options
     * @returns {DynamicModule}
     */
    public static forRoot(options: MongodbModuleOptions): DynamicModule {
        const mongoClientProvider = MongodbCoreModule.createMongoClientProvider(options),
            dbProvider = MongodbCoreModule.createDbProvider();

        return {
            global: true,
            module: MongodbCoreModule,
            imports: [],
            providers: [mongoClientProvider, dbProvider],
            exports: [mongoClientProvider, dbProvider],
        };
    }

    /**
     * @private
     * @param {MongodbModuleOptions} options
     * @returns {FactoryProvider}
     */
    private static createMongoClientProvider(options: MongodbModuleOptions): FactoryProvider {
        let client: MongoClient | null = null;

        return {
            provide: MongoClient,
            useFactory: async () => {
                if (client) return client;

                client = new MongoClient(`mongodb://${options.host}:${options.port}/${options.db}`, {
                    ...options.clientOptions,
                    ignoreUndefined: options.clientOptions?.ignoreUndefined ?? true
                });
                if (options.autoConnect) await client.connect();

                return client;
            },
        };
    }

    /**
     * @private
     * @returns {FactoryProvider}
     */
    private static createDbProvider(): FactoryProvider {
        let db: Db | null = null;

        return {
            provide: Db,
            useFactory: (client: MongoClient) => {
                if (!db) db = client.db();

                return db;
            },
            inject: [MongoClient],
        };
    }

    /** @param {MongoClient} client */
    public constructor(private readonly client: MongoClient) {}

    /** @returns {Promise<void>} */
    public async onApplicationShutdown(): Promise<void> {
        if (this.client) await this.client.close();
    }
}
