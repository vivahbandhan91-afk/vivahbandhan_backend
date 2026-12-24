import { Module, Logger } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const logger = new Logger('DatabaseModule');
        const host = configService.get<string>('database.host');
        const port = configService.get<number>('database.port');
        const username = configService.get<string>('database.username');
        const database = configService.get<string>('database.database');
        const useSsl = configService.get<boolean>('database.ssl');

        logger.log(
          `Configuring database connection: ${username}@${host}:${port}/${database} (SSL: ${useSsl ? 'enabled' : 'disabled'})`,
        );

        return {
          type: 'mysql',
          host,
          port,
          username,
          password: configService.get<string>('database.password'),
          database,
          timezone: 'Z',
          autoLoadEntities: true,
          synchronize: configService.get<boolean>('database.synchronize'),
          logging: configService.get<boolean>('database.logging'),
          ssl: useSsl ? { rejectUnauthorized: false } : undefined,
          extra: {
            connectionLimit: 10,
            waitForConnections: true,
            queueLimit: 0,
            enableKeepAlive: true,
            keepAliveInitialDelay: 10000,
            connectTimeout: 30000,
          },
        };
      },
    }),
  ],
})
export class DatabaseModule {}
