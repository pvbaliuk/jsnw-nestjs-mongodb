import type {MongoClientOptions} from 'mongodb';

export type MongodbModuleOptions = {
    host: string;
    port: number;
    db: string;
    clientOptions?: MongoClientOptions;
    autoConnect?: boolean;
};
