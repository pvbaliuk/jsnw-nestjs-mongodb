import {Module, type DynamicModule} from '@nestjs/common';

import {MongodbCoreModule} from './mongodb-core.module';
import type {MongodbModuleOptions} from './mongodb.types';

@Module({})
export class MongodbModule {
    /**
     * @param {MongodbOptions} options
     * @returns {DynamicModule}
     */
    public static forRoot(options: MongodbModuleOptions): DynamicModule {
        return {
            module: MongodbModule,
            imports: [MongodbCoreModule.forRoot(options)],
        };
    }
}
