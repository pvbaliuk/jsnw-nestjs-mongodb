import {Module, type DynamicModule} from '@nestjs/common';

import {MongodbCoreModule} from './mongodb-core.module';
import type {MongodbOptions} from './mongodb.types';

@Module({})
export class MongodbModule {
    /**
     * @param {MongodbOptions} options
     * @returns {DynamicModule}
     */
    public static forRoot(options: MongodbOptions): DynamicModule {
        return {
            module: MongodbModule,
            imports: [MongodbCoreModule.forRoot(options)],
        };
    }
}
